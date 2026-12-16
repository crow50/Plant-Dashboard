import { describe, it, expect } from 'vitest';
import { bed, gardenSnapshot, garden, T0 } from './fixtures';
import type { Snapshot } from './migrations';
import { planImport } from './merge';
import type { Area, Change, LogEntry, Task } from './records';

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

describe('open Tasks after a merge', () => {
  const task = (id: string, overrides: Partial<Task> = {}): Task => ({
    id, createdAt: T0, updatedAt: T0, plantId: 'p1', kind: 'water',
    dueDate: '2026-03-06', status: 'open', recurrence: { everyDays: 3 },
    ...overrides,
  });
  const merge = (mine: Task[], theirs: Task[]) =>
    // Cloned, as a parsed file never shares an object with what the device holds.
    puts(planImport(snapshotOf({ task: mine }), structuredClone(snapshotOf({ task: theirs })), 'merge', ctx));
  const cancelled = { status: 'cancelled', updatedAt: NOW };

  it('keeps the latest due date for a Plant and kind, and cancels the rest', () => {
    const changes = merge(
      [task('mine', { dueDate: '2026-03-07', updatedAt: '2026-03-09T00:00:00.000Z' })],
      [task('theirs', { dueDate: '2026-03-12' })],
    );

    expect(changes.theirs).toMatchObject({ status: 'open' });
    expect(changes.mine).toMatchObject(cancelled);
  });

  it('cancels the incoming Task when the device has the later due date', () => {
    const changes = merge([task('mine', { dueDate: '2026-03-12' })], [task('theirs')]);

    expect(changes.mine).toBeUndefined();
    expect(changes.theirs).toMatchObject(cancelled);
  });

  it('breaks a tie on due date by the later update', () => {
    const changes = merge(
      [task('mine', { updatedAt: '2026-03-05T00:00:00.000Z' })],
      [task('theirs')],
    );

    expect(changes.theirs).toMatchObject(cancelled);
  });

  it('leaves other Plants, other kinds and closed Tasks alone', () => {
    const changes = merge(
      [task('mine')],
      [task('feed', { kind: 'feed' }), task('other', { plantId: 'p2' }), task('done', { status: 'done' })],
    );

    expect(Object.values(changes).map(c => (c as Task).status).sort()).toEqual(['done', 'open', 'open']);
    expect(changes.mine).toBeUndefined();
  });
});

describe('Area nesting after a merge', () => {
  const later = '2026-03-06T00:00:00.000Z';
  const latest = '2026-03-08T00:00:00.000Z';
  const merge = (mine: Area[], theirs: Area[]) =>
    puts(planImport(snapshotOf({ area: mine }), structuredClone(snapshotOf({ area: theirs })), 'merge', ctx));

  it('breaks a loop the two sides made between them, keeping the newer link', () => {
    const changes = merge(
      [area('a', { parentAreaId: 'b', updatedAt: later }), area('b')],
      [area('a'), area('b', { parentAreaId: 'a', updatedAt: latest })],
    );

    expect(changes.b).toMatchObject({ parentAreaId: 'a' });
    expect(changes.a).toMatchObject({ updatedAt: NOW });
    expect((changes.a as Area).parentAreaId).toBeUndefined();
  });

  it('keeps nesting one level deep', () => {
    const changes = merge(
      [area('a'), area('b', { parentAreaId: 'a', updatedAt: later }), area('c')],
      [area('a'), area('b'), area('c', { parentAreaId: 'b', updatedAt: latest })],
    );

    expect((changes.b as Area).parentAreaId).toBeUndefined();
    expect(changes.c).toMatchObject({ parentAreaId: 'b' });
  });

  it('leaves sound nesting as it is', () => {
    const nested = [area('a'), area('b', { parentAreaId: 'a' }), area('c', { parentAreaId: 'a' })];

    expect(merge(nested, nested).b).toBeUndefined();
  });
});
