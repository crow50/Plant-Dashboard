// What an import does, as pure logic: which choices to offer and which changes to make
// (issue #54). Merge follows the sync rules: union by `id`, last writer wins on `updatedAt`,
// a tombstone beats an older edit, and one Log Entry survives per Task.
import type { Snapshot } from '../db/migrations';
import {
  STORE_NAMES,
  type Change,
  type LogEntry,
  type Records,
  type StoreName,
  type StoredRecord,
} from '../db/records';

/** A file older than this cannot be merged: tombstones compacted since could let deletions resurface. */
export const MERGE_WINDOW_DAYS = 90;

export type ImportMode = 'merge' | 'replace';

export type ImportChoices =
  | { kind: 'restore' }
  | { kind: 'same-garden'; canMerge: boolean }
  | { kind: 'different-garden' };

const isLive = (record: StoredRecord) => !record.deletedAt;

export function countRecords(snapshot: Snapshot): Record<StoreName, number> {
  return Object.fromEntries(
    STORE_NAMES.map(store => [store, (snapshot[store] as StoredRecord[]).filter(isLive).length]),
  ) as Record<StoreName, number>;
}

export function importChoices(
  local: Snapshot,
  file: { gardenId: string; exportedAt: string },
  now: string,
): ImportChoices {
  const empty = STORE_NAMES.every(store => (local[store] as StoredRecord[]).every(r => !isLive(r)));
  if (empty) return { kind: 'restore' };
  const localGarden = local.garden.find(isLive);
  if (localGarden?.id !== file.gardenId) return { kind: 'different-garden' };
  const oldest = Date.parse(now) - MERGE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return { kind: 'same-garden', canMerge: Date.parse(file.exportedAt) > oldest };
}

/** The record that wins: the later `updatedAt`; at a tie the device's, unless only the file's is a tombstone. */
function winner<R extends StoredRecord>(local: R, incoming: R): R {
  if (incoming.updatedAt > local.updatedAt) return incoming;
  if (incoming.updatedAt === local.updatedAt && incoming.deletedAt && !local.deletedAt) return incoming;
  return local;
}

function mergeStore<S extends StoreName>(store: S, local: Records[S][], incoming: Records[S][]) {
  const known = new Map<string, Records[S]>(local.map(record => [record.id, record]));
  const changes: Change[] = [];
  for (const record of incoming) {
    const mine = known.get(record.id);
    if (!mine || winner(mine, record) === record) {
      changes.push({ store, put: record } as Change);
      known.set(record.id, record);
    }
  }
  return { changes, merged: [...known.values()] };
}

/** Two live entries for one Task cannot both stand: the later is kept and the other tombstoned. */
function dedupeByTask(entries: LogEntry[], written: Map<string, Change>, now: string) {
  const byTask = new Map<string, LogEntry>();
  const later = (a: LogEntry, b: LogEntry) =>
    a.updatedAt !== b.updatedAt ? a.updatedAt > b.updatedAt : a.id > b.id;
  for (const entry of entries.filter(e => isLive(e) && e.taskId)) {
    const kept = byTask.get(entry.taskId!);
    if (!kept) {
      byTask.set(entry.taskId!, entry);
      continue;
    }
    const [keep, lose] = later(entry, kept) ? [entry, kept] : [kept, entry];
    byTask.set(entry.taskId!, keep);
    written.set(lose.id, {
      store: 'logEntry',
      put: { ...lose, deletedAt: now, updatedAt: now },
    });
  }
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

  const changes: Change[] = [];
  for (const store of STORE_NAMES) {
    const merged = mergeStore(store, local[store], file[store]);
    if (store === 'logEntry') {
      const written = new Map<string, Change>(
        merged.changes.map(change => [(change as { put: StoredRecord }).put.id, change]),
      );
      dedupeByTask(merged.merged as LogEntry[], written, now);
      changes.push(...written.values());
    } else {
      changes.push(...merged.changes);
    }
  }
  return changes;
}

/** How many live records an import wrote. */
export const importedCount = (changes: Change[]) =>
  changes.filter(change => 'put' in change && !change.put.deletedAt).length;
