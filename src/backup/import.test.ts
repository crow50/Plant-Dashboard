import { describe, it, expect } from 'vitest';
import type { Snapshot } from '../db/migrations';
import type { Area, Change, LogEntry } from '../db/records';
import { bed, emptySnapshot, garden, gardenSnapshot, T0 } from './fixtures';
import { countRecords, importChoices, importedCount, planImport } from './import';

const NOW = '2026-03-10T09:00:00.000Z';
const ctx = { now: NOW };

const area = (id: string, overrides: Partial<Area> = {}): Area => ({ ...bed, id, ...overrides });
const entry = (id: string, overrides: Partial<LogEntry> = {}): LogEntry => ({
  id,
  createdAt: T0,
  updatedAt: T0,
  date: '2026-03-04',
  kind: 'water',
  plantId: 'p1',
  ...overrides,
});
const snapshotOf = (parts: Partial<Snapshot>): Snapshot => ({ ...gardenSnapshot, ...parts });

const puts = (changes: Change[]) =>
  Object.fromEntries(changes.filter(c => 'put' in c).map(c => [(c as { put: { id: string } }).put.id, (c as { put: object }).put]));
const deletes = (changes: Change[]) => changes.filter(c => 'delete' in c).map(c => (c as { delete: string }).delete);

describe('which choices an import offers', () => {
  const file = { gardenId: garden.id, exportedAt: '2026-03-05T08:00:00.000Z' };

  it('restores without asking when this device has no data', () => {
    expect(importChoices(emptySnapshot, file, NOW)).toEqual({ kind: 'restore' });
  });

  it('offers Merge and Replace for the same Garden, when the file is under 90 days old', () => {
    expect(importChoices(gardenSnapshot, file, NOW)).toEqual({ kind: 'same-garden', canMerge: true });
  });

  it('offers only Replace for the same Garden once the file is 90 days old, so old deletions cannot resurface', () => {
    const justUnder = { ...file, exportedAt: '2025-12-10T09:00:01.000Z' };
    const exactly = { ...file, exportedAt: '2025-12-10T09:00:00.000Z' };

    expect(importChoices(gardenSnapshot, justUnder, NOW)).toMatchObject({ canMerge: true });
    expect(importChoices(gardenSnapshot, exactly, NOW)).toMatchObject({ canMerge: false });
  });

  it('never merges a different Garden', () => {
    expect(importChoices(gardenSnapshot, { ...file, gardenId: 'other' }, NOW)).toEqual({
      kind: 'different-garden',
    });
  });

  it('counts tombstones as no data', () => {
    const erased = snapshotOf({ garden: [{ ...garden, deletedAt: T0 }], area: [] });

    expect(importChoices(erased, file, NOW)).toEqual({ kind: 'restore' });
  });
});

describe('previewing a file', () => {
  it('counts the live records in each store, leaving tombstones out', () => {
    const file = snapshotOf({
      area: [area('a'), area('b', { deletedAt: T0 })],
      logEntry: [entry('l1')],
    });

    expect(countRecords(file)).toEqual({
      garden: 1, area: 1, plant: 0, customPlantGuide: 0, task: 0, logEntry: 1, supply: 0, soilTest: 0,
    });
  });
});

describe('merging a file into this device', () => {
  it('adds records the device lacks and leaves records the file lacks alone', () => {
    const local = snapshotOf({ area: [area('local-only')] });
    const file = snapshotOf({ area: [area('file-only')] });

    const changes = planImport(local, file, 'merge', ctx);

    expect(puts(changes)['file-only']).toBeDefined();
    expect(puts(changes)['local-only']).toBeUndefined();
    expect(deletes(changes)).toEqual([]);
  });

  it('takes the file record when it was updated later', () => {
    const local = snapshotOf({ area: [area('a', { name: 'Old' })] });
    const file = snapshotOf({ area: [area('a', { name: 'New', updatedAt: '2026-03-06T00:00:00.000Z' })] });

    expect(puts(planImport(local, file, 'merge', ctx)).a).toMatchObject({ name: 'New' });
  });

  it('keeps the device record when it was updated later, or at the same moment', () => {
    const later = '2026-03-06T00:00:00.000Z';
    const local = snapshotOf({ area: [area('a', { name: 'Mine', updatedAt: later }), area('b', { name: 'Mine' })] });
    const file = snapshotOf({ area: [area('a', { name: 'Theirs' }), area('b', { name: 'Theirs' })] });

    const changes = puts(planImport(local, file, 'merge', ctx));

    expect(changes.a).toBeUndefined();
    expect(changes.b).toBeUndefined();
  });

  it('lets a tombstone beat an older edit, from either side', () => {
    const deletedAt = '2026-03-06T00:00:00.000Z';
    const dead = (id: string) => area(id, { deletedAt, updatedAt: deletedAt });
    const local = snapshotOf({ area: [area('from-file'), dead('from-local')] });
    const file = snapshotOf({ area: [dead('from-file'), area('from-local')] });

    const changes = puts(planImport(local, file, 'merge', ctx));

    expect(changes['from-file']).toMatchObject({ deletedAt });
    expect(changes['from-local']).toBeUndefined();
  });

  it('lets a later edit beat an older tombstone', () => {
    const deletedAt = '2026-03-06T00:00:00.000Z';
    const local = snapshotOf({ area: [area('a', { deletedAt, updatedAt: deletedAt })] });
    const file = snapshotOf({ area: [area('a', { name: 'Revived', updatedAt: '2026-03-08T00:00:00.000Z' })] });

    expect(puts(planImport(local, file, 'merge', ctx)).a).toMatchObject({ name: 'Revived' });
  });

  it('keeps one Log Entry per Task: the later one, with the other tombstoned', () => {
    const local = snapshotOf({ logEntry: [entry('mine', { taskId: 't1', updatedAt: '2026-03-04T10:00:00.000Z' })] });
    const file = snapshotOf({ logEntry: [entry('theirs', { taskId: 't1', updatedAt: '2026-03-04T12:00:00.000Z' })] });

    const changes = puts(planImport(local, file, 'merge', ctx));

    expect(changes.theirs).not.toHaveProperty('deletedAt');
    expect(changes.mine).toMatchObject({ deletedAt: NOW, updatedAt: NOW });
  });

  it('tombstones the incoming Log Entry when the device already has the later one', () => {
    const local = snapshotOf({ logEntry: [entry('mine', { taskId: 't1', updatedAt: '2026-03-04T12:00:00.000Z' })] });
    const file = snapshotOf({ logEntry: [entry('theirs', { taskId: 't1', updatedAt: '2026-03-04T10:00:00.000Z' })] });

    const changes = puts(planImport(local, file, 'merge', ctx));

    expect(changes.mine).toBeUndefined();
    expect(changes.theirs).toMatchObject({ deletedAt: NOW });
  });

  it('does not touch Log Entries that have no Task', () => {
    const local = snapshotOf({ logEntry: [entry('a')] });
    const file = snapshotOf({ logEntry: [entry('b')] });

    const changes = puts(planImport(local, file, 'merge', ctx));

    expect(changes.b).not.toHaveProperty('deletedAt');
    expect(changes.a).toBeUndefined();
  });
});

describe('replacing this device with a file', () => {
  it('writes every record of the file and deletes every record it lacks', () => {
    const local = snapshotOf({ area: [area('local-only'), area('shared', { name: 'Mine' })] });
    const file = snapshotOf({ area: [area('shared', { name: 'Theirs' }), area('file-only')] });

    const changes = planImport(local, file, 'replace', ctx);

    expect(Object.keys(puts(changes)).sort()).toEqual(['file-only', 'garden-1', 'shared']);
    expect(puts(changes).shared).toMatchObject({ name: 'Theirs' });
    expect(deletes(changes)).toEqual(['local-only']);
  });

  it('replaces a different Garden entirely', () => {
    const other = snapshotOf({ garden: [{ ...garden, id: 'other-garden' }], area: [] });

    const changes = planImport(gardenSnapshot, other, 'replace', ctx);

    expect(deletes(changes).sort()).toEqual(['area-1', 'garden-1']);
    expect(puts(changes)['other-garden']).toBeDefined();
  });
});

describe('reporting what an import wrote', () => {
  it('counts the live records written, not tombstones or deletes', () => {
    const changes: Change[] = [
      { store: 'area', put: area('a') },
      { store: 'area', put: area('b', { deletedAt: T0 }) },
      { store: 'area', delete: 'c' },
    ];

    expect(importedCount(changes)).toBe(1);
  });
});
