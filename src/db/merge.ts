// The sync merge rules, shared by import and (later) Drive sync: union by `id`, last writer wins
// on `updatedAt`, a tombstone beats an older edit, and one Log Entry survives per Task.
import type { Snapshot } from './migrations';
import { STORE_NAMES, type Change, type LogEntry, type StoredRecord } from './records';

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

/** Two live entries for one Task cannot both stand: every one but the latest. */
function supersededEntries(entries: Iterable<LogEntry>) {
  const later = (a: LogEntry, b: LogEntry) =>
    a.updatedAt !== b.updatedAt ? a.updatedAt > b.updatedAt : a.id > b.id;
  const byTask = new Map<string, LogEntry>();
  const superseded: LogEntry[] = [];
  for (const entry of entries) {
    if (!isLive(entry) || !entry.taskId) continue;
    const kept = byTask.get(entry.taskId);
    if (!kept) {
      byTask.set(entry.taskId, entry);
      continue;
    }
    const [keep, lose] = later(entry, kept) ? [entry, kept] : [kept, entry];
    byTask.set(entry.taskId, keep);
    superseded.push(lose);
  }
  return superseded;
}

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
    if (store === 'logEntry') {
      const merged = new Map([...local.logEntry, ...writes.values()].map(e => [e.id, e as LogEntry]));
      for (const lose of supersededEntries(merged.values())) {
        writes.set(lose.id, { ...lose, deletedAt: now, updatedAt: now });
      }
    }
    return [...writes.values()].map(put => ({ store, put }) as Change);
  });
}
