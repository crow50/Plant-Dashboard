// The sync merge rules, shared by import and (later) Drive sync: union by `id`, last writer wins
// on `updatedAt`, a tombstone beats an older edit. Two sound sides can still merge into something
// unsound, so afterwards: one Log Entry per Task, one open Task per Plant and kind, and Areas
// nested one level deep.
import type { Snapshot } from './migrations';
import { brokenLinks } from './nesting';
import {
  STORE_NAMES,
  type Area,
  type Change,
  type LogEntry,
  type StoreName,
  type StoredRecord,
  type Task,
} from './records';

export type ImportMode = 'merge' | 'replace';

const isLive = (record: StoredRecord) => !record.deletedAt;

/** The record that wins: the later `updatedAt`; at a tie the device's, unless only the file's is a tombstone. */
function winner<R extends StoredRecord>(local: R, incoming: R): R {
  if (incoming.updatedAt > local.updatedAt) return incoming;
  if (incoming.updatedAt === local.updatedAt && incoming.deletedAt && !local.deletedAt) return incoming;
  return local;
}

/** The file's records that are new to the device or win over its copy, by id. */
function incomingWinners<R extends StoredRecord>(local: R[], incoming: R[]) {
  const mine = new Map(local.map(record => [record.id, record]));
  const wins = (record: R) => {
    const held = mine.get(record.id);
    return !held || winner(held, record) === record;
  };
  return new Map(incoming.filter(wins).map(record => [record.id, record]));
}

/** All but the best record of each group. */
function superseded<R>(records: R[], groupOf: (record: R) => string, beats: (a: R, b: R) => boolean) {
  const best = new Map<string, R>();
  const beaten: R[] = [];
  for (const record of records) {
    const held = best.get(groupOf(record));
    if (held === undefined) {
      best.set(groupOf(record), record);
      continue;
    }
    const [keep, lose] = beats(record, held) ? [record, held] : [held, record];
    best.set(groupOf(record), keep);
    beaten.push(lose);
  }
  return beaten;
}

const newer = (a: StoredRecord, b: StoredRecord) =>
  a.updatedAt !== b.updatedAt ? a.updatedAt > b.updatedAt : a.id > b.id;

/** What to rewrite in a merged store, so that it holds what the app's own commands allow. */
const REPAIRS: Partial<Record<StoreName, (merged: never[], now: string) => StoredRecord[]>> = {
  logEntry: (entries: LogEntry[], now) =>
    superseded(
      entries.filter(entry => isLive(entry) && entry.taskId),
      entry => entry.taskId!,
      newer,
    ).map(entry => ({ ...entry, deletedAt: now, updatedAt: now })),
  // The latest due date stays open, then the later update (issue #44).
  task: (tasks: Task[], now) =>
    superseded(
      tasks.filter(task => isLive(task) && task.status === 'open'),
      task => `${task.plantId} ${task.kind}`,
      (a, b) => (a.dueDate !== b.dueDate ? a.dueDate > b.dueDate : newer(a, b)),
    ).map(task => ({ ...task, status: 'cancelled', updatedAt: now })),
  area: (areas: Area[], now) =>
    brokenLinks(areas).map(area => ({ ...area, parentAreaId: undefined, updatedAt: now })),
};

export function planImport(
  local: Snapshot,
  file: Snapshot,
  mode: ImportMode,
  { now }: { now: string },
): Change[] {
  if (mode === 'replace') {
    return STORE_NAMES.flatMap(store => {
      const kept = new Set((file[store] as StoredRecord[]).map(r => r.id));
      return [
        ...(local[store] as StoredRecord[])
          .filter(r => !kept.has(r.id))
          .map(r => ({ store, delete: r.id }) as Change),
        ...(file[store] as StoredRecord[]).map(r => ({ store, put: r }) as Change),
      ];
    });
  }

  return STORE_NAMES.flatMap(store => {
    const writes = incomingWinners<StoredRecord>(local[store], file[store]);
    const merged = new Map(
      [...(local[store] as StoredRecord[]), ...writes.values()].map(record => [record.id, record]),
    );
    const repaired = REPAIRS[store]?.([...merged.values()] as never[], now) ?? [];
    for (const record of repaired) writes.set(record.id, record);
    return [...writes.values()].map(put => ({ store, put }) as Change);
  });
}
