import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup, type BackupHeader } from '../backup/file';
import { bed, emptySnapshot, garden, gardenSnapshot, T0 } from '../db/fixtures';
import type { Snapshot } from '../db/migrations';
import type { Area, Supply } from '../db/records';
import { applyChanges, COMPACTION_DAYS, planSync, type RemoteFile } from './plan';

// Issue #84, the merge half: what one sync run does, as pure logic. Rules from the Drive sync design (#48).
const NOW = '2026-06-01T09:00:00.000Z';
const day = (n: number) => new Date(Date.parse(NOW) + n * 86400000).toISOString();
const LAST = day(-3); // this device last synced three days ago

const area = (id: string, over: Partial<Area> = {}): Area => ({ ...bed, id, ...over });
const supply = (id: string, over: Partial<Supply> = {}): Supply => ({
  id,
  createdAt: T0,
  updatedAt: T0,
  name: 'Feather meal',
  category: 'fertilizer',
  unit: 'lb',
  quantity: 5,
  ...over,
});
const snap = (parts: Partial<Snapshot>): Snapshot => ({ ...gardenSnapshot, ...parts });
const header = (over: Partial<BackupHeader> = {}): BackupHeader => ({
  exportedAt: day(-1),
  deviceId: 'phone-2',
  compactedThrough: null,
  gardenId: garden.id,
  ...over,
});
const remote = (snapshot: Snapshot, over: Partial<BackupHeader> = {}): RemoteFile => ({ header: header(over), snapshot });
const ctx = { now: NOW, deviceId: 'phone-1', lastSyncedAt: LAST as string | null };

function merged(plan: ReturnType<typeof planSync>) {
  if (plan.kind !== 'merged') throw new Error(`expected a merge, got ${plan.kind}`);
  return plan;
}
const idsOf = (snapshot: Snapshot, store: keyof Snapshot) => snapshot[store].map(r => r.id).sort();

describe('union and last writer wins', () => {
  it('adds what each side lacks, so both end up with everything', () => {
    const local = snap({ area: [bed, area('mine')] });
    const file = remote(snap({ area: [bed, area('theirs')] }));
    const plan = merged(planSync(local, file, ctx));
    expect(idsOf(applyChanges(local, plan.changes), 'area')).toEqual(['area-1', 'mine', 'theirs']);
    // The file lacks 'mine', so it has to be pushed.
    expect(plan.push).not.toBeNull();
    expect(idsOf(parseOk(plan.push!).snapshot, 'area')).toEqual(['area-1', 'mine', 'theirs']);
  });

  it('keeps the later edit of the same record, whichever side it came from', () => {
    const local = snap({ area: [area('a', { name: 'Mine', updatedAt: day(-1) })] });
    const file = remote(snap({ area: [area('a', { name: 'Theirs', updatedAt: day(-2) })] }));
    const plan = merged(planSync(local, file, ctx));
    expect(applyChanges(local, plan.changes).area[0].name).toBe('Mine');

    const newerFile = remote(snap({ area: [area('a', { name: 'Theirs', updatedAt: day(-0.5) })] }));
    const plan2 = merged(planSync(local, newerFile, ctx));
    expect(applyChanges(local, plan2.changes).area[0].name).toBe('Theirs');
    expect(plan2.push).toBeNull(); // the file already holds the winner: nothing to upload
  });

  it('a deletion beats an older edit, and an edit after the deletion beats the tombstone', () => {
    const tomb = area('a', { updatedAt: day(-2), deletedAt: day(-2) });
    const oldEdit = merged(planSync(snap({ area: [area('a', { updatedAt: day(-4) })] }), remote(snap({ area: [tomb] })), ctx));
    expect(applyChanges(snap({ area: [area('a', { updatedAt: day(-4) })] }), oldEdit.changes).area[0].deletedAt).toBeDefined();

    const local = snap({ area: [area('a', { name: 'Revived', updatedAt: day(-1) })] });
    const revived = merged(planSync(local, remote(snap({ area: [tomb] })), ctx));
    expect(applyChanges(local, revived.changes).area[0]).toMatchObject({ name: 'Revived' });
    expect(applyChanges(local, revived.changes).area[0].deletedAt).toBeUndefined();
  });

  it('applies the import repairs: two open Tasks for one Plant and kind leave one', () => {
    const task = (id: string, dueDate: string) => ({
      id, createdAt: T0, updatedAt: T0, plantId: 'p1', kind: 'water' as const, dueDate, status: 'open' as const, recurrence: null,
    });
    const local = snap({ task: [task('t1', '2026-06-02')] });
    const file = remote(snap({ task: [task('t2', '2026-06-09')] }));
    const result = applyChanges(local, merged(planSync(local, file, ctx)).changes);
    expect(result.task.filter(t => t.status === 'open')).toHaveLength(1);
  });
});

describe('Gardens', () => {
  it('never merges different Garden ids: it says so, and changes nothing', () => {
    const file = remote(snap({}), { gardenId: 'another-garden' });
    expect(planSync(snap({}), file, ctx)).toEqual({ kind: 'different-garden' });
  });

  it('an empty device restores from the file without asking, even with a different id', () => {
    const file = remote(snap({ area: [area('theirs')] }));
    const plan = planSync(emptySnapshot, file, ctx);
    expect(plan.kind).toBe('restore');
    if (plan.kind !== 'restore') return;
    const restored = applyChanges(emptySnapshot, plan.changes);
    expect(idsOf(restored, 'area')).toEqual(['theirs']);
    expect(restored.garden).toHaveLength(1);

    const other = planSync(emptySnapshot, remote(snap({}), { gardenId: 'another-garden' }), ctx);
    expect(other.kind).toBe('restore');
  });

  it('with no file in Drive yet, the first push is this device in full', () => {
    const plan = planSync(snap({ area: [bed, area('mine')] }), null, ctx);
    expect(plan.kind).toBe('first-push');
    if (plan.kind !== 'first-push') return;
    const file = parseOk(plan.push);
    expect(file.header).toMatchObject({ gardenId: garden.id, deviceId: 'phone-1', exportedAt: NOW, compactedThrough: null });
    expect(idsOf(file.snapshot, 'area')).toEqual(['area-1', 'mine']);
  });

  it('with no file and nothing on the device, there is nothing to do', () => {
    expect(planSync(emptySnapshot, null, ctx)).toEqual({ kind: 'nothing' });
  });
});

describe('compaction', () => {
  const old = day(-(COMPACTION_DAYS + 10));
  const fresh = day(-10);

  it('a push drops tombstones older than 90 days, from the file and the device, and writes compactedThrough', () => {
    const local = snap({ area: [bed, area('gone-long-ago', { updatedAt: old, deletedAt: old }), area('gone-lately', { updatedAt: fresh, deletedAt: fresh })] });
    const file = remote(snap({ area: [bed] })); // the file lacks both tombstones, so a push happens
    const plan = merged(planSync(local, file, ctx));
    const pushed = parseOk(plan.push!);
    expect(idsOf(pushed.snapshot, 'area')).toEqual(['area-1', 'gone-lately']);
    expect(pushed.header.compactedThrough).toBe(day(-COMPACTION_DAYS));
    // The device drops it too, or its store would keep growing.
    expect(idsOf(applyChanges(local, plan.changes), 'area')).toEqual(['area-1', 'gone-lately']);
  });

  it('the file keeps the later compactedThrough, and it never moves back', () => {
    const later = day(-5);
    const file = remote(snap({ area: [bed] }), { compactedThrough: later });
    const local = snap({ area: [bed, area('mine')] });
    expect(parseOk(merged(planSync(local, file, ctx)).push!).header.compactedThrough).toBe(later);
  });

  it('compactedThrough stays as it was when no tombstone was dropped', () => {
    const local = snap({ area: [bed, area('mine')] });
    expect(parseOk(merged(planSync(local, remote(snap({ area: [bed] })), ctx)).push!).header.compactedThrough).toBeNull();
  });

  it('a device that last synced before compactedThrough drops a record the file lacks and it has not touched', () => {
    const through = day(-30);
    const local = snap({ area: [bed, area('deleted-elsewhere', { updatedAt: day(-60) })] });
    const file = remote(snap({ area: [bed] }), { compactedThrough: through });
    const plan = merged(planSync(local, file, { ...ctx, lastSyncedAt: day(-45) }));
    expect(idsOf(applyChanges(local, plan.changes), 'area')).toEqual(['area-1']);
  });

  it('but keeps and pushes one it edited after that sync', () => {
    const local = snap({ area: [bed, area('edited-since', { updatedAt: day(-40) })] });
    const file = remote(snap({ area: [bed] }), { compactedThrough: day(-30) });
    const plan = merged(planSync(local, file, { ...ctx, lastSyncedAt: day(-45) }));
    expect(idsOf(applyChanges(local, plan.changes), 'area')).toEqual(['area-1', 'edited-since']);
    expect(idsOf(parseOk(plan.push!).snapshot, 'area')).toEqual(['area-1', 'edited-since']);
  });

  it('keeps absent records when the last sync was after compactedThrough, or there never was one', () => {
    const local = snap({ area: [bed, area('mine', { updatedAt: day(-60) })] });
    const file = remote(snap({ area: [bed] }), { compactedThrough: day(-30) });
    for (const lastSyncedAt of [day(-10), null]) {
      const plan = merged(planSync(local, file, { ...ctx, lastSyncedAt }));
      expect(idsOf(applyChanges(local, plan.changes), 'area')).toContain('mine');
    }
  });

  it('never drops the Garden that way', () => {
    const file = remote(snap({ garden: [{ ...garden, updatedAt: day(-1) }] }), { compactedThrough: day(-30) });
    const local = snap({ garden: [{ ...garden, updatedAt: day(-60) }] });
    const plan = merged(planSync(local, file, { ...ctx, lastSyncedAt: day(-45) }));
    expect(applyChanges(local, plan.changes).garden).toHaveLength(1);
  });
});

describe('stock conflicts', () => {
  it('names a Supply whose quantity both devices changed since the last sync', () => {
    const local = snap({ supply: [supply('s1', { quantity: 4, updatedAt: day(-1) })] });
    const file = remote(snap({ supply: [supply('s1', { quantity: 3, updatedAt: day(-2) })] }));
    expect(merged(planSync(local, file, ctx)).stockChecks).toEqual(['s1']);
  });

  it('says nothing when only one side changed it, or both changed it to the same number', () => {
    const base = supply('s1', { updatedAt: day(-10) });
    const oneSide = planSync(snap({ supply: [base] }), remote(snap({ supply: [supply('s1', { quantity: 3, updatedAt: day(-2) })] })), ctx);
    expect(merged(oneSide).stockChecks).toEqual([]);
    const same = planSync(
      snap({ supply: [supply('s1', { quantity: 3, updatedAt: day(-1) })] }),
      remote(snap({ supply: [supply('s1', { quantity: 3, updatedAt: day(-2) })] })),
      ctx,
    );
    expect(merged(same).stockChecks).toEqual([]);
  });

  it('without a last sync there is no baseline, so a difference in quantity is flagged to be safe', () => {
    const local = snap({ supply: [supply('s1', { quantity: 4 })] });
    const file = remote(snap({ supply: [supply('s1', { quantity: 3 })] }));
    expect(merged(planSync(local, file, { ...ctx, lastSyncedAt: null })).stockChecks).toEqual(['s1']);
  });
});

describe('when to push', () => {
  it('pushes nothing when the device and the file already agree', () => {
    const same = snap({ area: [bed] });
    const plan = merged(planSync(same, remote(structuredClone(same)), ctx)); // a downloaded file is a copy
    expect(plan.push).toBeNull();
    expect(plan.changes).toEqual([]);
  });

  it('pushes the device\'s own edit, in the shared backup format that Import reads', () => {
    const local = snap({ area: [area('area-1', { name: 'Renamed', updatedAt: day(-0.1) })] });
    const plan = merged(planSync(local, remote(snap({ area: [bed] })), ctx));
    const file = parseOk(plan.push!);
    expect(file.header).toMatchObject({ deviceId: 'phone-1', exportedAt: NOW, gardenId: garden.id });
    expect(file.snapshot.area[0].name).toBe('Renamed');
  });
});

describe('the shared file format', () => {
  it('Export writes compactedThrough null; a sync writes a date; both parse', () => {
    const exported = parseOk(buildBackup(gardenSnapshot, { exportedAt: NOW, deviceId: 'd' }));
    expect(exported.header.compactedThrough).toBeNull();
    const synced = parseOk(buildBackup(gardenSnapshot, { exportedAt: NOW, deviceId: 'd', compactedThrough: day(-90) }));
    expect(synced.header.compactedThrough).toBe(day(-90));
  });
});

function parseOk(raw: string) {
  const parsed = parseBackup(raw);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed;
}
