// One Drive sync run, as pure logic (issue #84, rules from the design in #48). It reads this device's snapshot and
// the Drive file and says what to write here, what to upload and which Supplies to double-check. It touches no
// storage and no network: sign-in, download and upload come later, and this stays the same under them.
//
// It reuses the import merge (`db/merge`: union by id, last writer wins on `updatedAt`, a tombstone beats an older
// edit, then the repairs) so a sync and an Import of the same file always agree. What a sync adds is compaction,
// the Garden-id rule, the stock check and the decision whether anything needs uploading.
import { buildBackup, type BackupHeader } from '../backup/file';
import { planImport } from '../db/merge';
import type { Snapshot } from '../db/migrations';
import { STORE_NAMES, type Change, type StoreName, type StoredRecord, type Supply } from '../db/records';

/** A pushing device drops tombstones older than this many days. */
export const COMPACTION_DAYS = 90;

const DAY = 24 * 60 * 60 * 1000;
const at = (iso: string) => Date.parse(iso);
const isLive = (record: StoredRecord) => !record.deletedAt;
const records = (snapshot: Snapshot, store: StoreName) => snapshot[store] as StoredRecord[];

/** The file in Drive, already read, checked and migrated by `parseBackup`. */
export interface RemoteFile {
  header: BackupHeader;
  snapshot: Snapshot;
}

export interface SyncContext {
  now: string;
  deviceId: string;
  /** When this device last finished a sync with this file, or null if it never has. Kept on the device, never synced. */
  lastSyncedAt: string | null;
}

export type SyncPlan =
  /** Nothing here and nothing in Drive. */
  | { kind: 'nothing' }
  /** Drive has no file yet: upload this device in full. */
  | { kind: 'first-push'; push: string }
  /** The device holds nothing: take the file as it is, with no question. Replaces the device's tombstones too. */
  | { kind: 'restore'; changes: Change[] }
  /** The file is another Garden's. Never merged: the owner picks a side (and is offered an export of the other first). */
  | { kind: 'different-garden' }
  | {
      kind: 'merged';
      /** What to write on this device. */
      changes: Change[];
      /** The file text to upload, or null when Drive already holds the result. */
      push: string | null;
      /** Supplies whose quantity both devices changed: the Shed offers a "Check stock" note and a Stocktake. */
      stockChecks: string[];
    };

/** The snapshot after the changes are written, as the store would hold it. */
export function applyChanges(snapshot: Snapshot, changes: Change[]): Snapshot {
  const next = Object.fromEntries(
    STORE_NAMES.map(store => [store, new Map(records(snapshot, store).map(record => [record.id, record]))]),
  ) as Record<StoreName, Map<string, StoredRecord>>;
  for (const change of changes) {
    if ('delete' in change) next[change.store].delete(change.delete);
    else next[change.store].set(change.put.id, change.put);
  }
  return Object.fromEntries(STORE_NAMES.map(store => [store, [...next[store].values()]])) as unknown as Snapshot;
}

const isEmpty = (snapshot: Snapshot) => STORE_NAMES.every(store => records(snapshot, store).every(r => !isLive(r)));

/**
 * Records this device holds that Drive lacks because another device deleted them and a later push dropped the
 * tombstone. Only when this device last synced before that compaction, and only if it has not touched them since.
 * Anything edited after the last sync survives, and is pushed. The Garden is never dropped.
 */
function deletedElsewhere(local: Snapshot, file: RemoteFile, lastSyncedAt: string | null): Change[] {
  const through = file.header.compactedThrough;
  if (lastSyncedAt === null || through === null || at(lastSyncedAt) >= at(through)) return [];
  return STORE_NAMES.filter(store => store !== 'garden').flatMap(store => {
    const inFile = new Set(records(file.snapshot, store).map(r => r.id));
    return records(local, store)
      .filter(r => !inFile.has(r.id) && at(r.updatedAt) <= at(lastSyncedAt))
      .map(r => ({ store, delete: r.id }) as Change);
  });
}

/** The snapshot without its tombstones older than the cutoff, and how many went. */
function compact(snapshot: Snapshot, cutoff: string) {
  let dropped = 0;
  const kept = Object.fromEntries(
    STORE_NAMES.map(store => [
      store,
      records(snapshot, store).filter(r => {
        const old = r.deletedAt !== undefined && at(r.deletedAt) < at(cutoff);
        if (old) dropped++;
        return !old;
      }),
    ]),
  ) as unknown as Snapshot;
  return { kept, dropped };
}

/** Both sides changed this Supply's counter since the last sync and disagree: one deduction may have been lost. */
function stockChecks(local: Snapshot, file: Snapshot, lastSyncedAt: string | null): string[] {
  const theirs = new Map(file.supply.map(supply => [supply.id, supply]));
  const changedSince = (supply: Supply) => lastSyncedAt === null || at(supply.updatedAt) > at(lastSyncedAt);
  return local.supply
    .filter(isLive)
    .filter(mine => {
      const other = theirs.get(mine.id);
      return other !== undefined && isLive(other) && changedSince(mine) && changedSince(other) && mine.quantity !== other.quantity;
    })
    .map(supply => supply.id);
}

/** Whether Drive's copy differs from what it should now hold. Every edit moves `updatedAt`, so id and time say it. */
function differs(next: Snapshot, header: BackupHeader, compactedThrough: string | null, file: RemoteFile) {
  if (compactedThrough !== header.compactedThrough) return true;
  return STORE_NAMES.some(store => {
    const held = new Map(records(file.snapshot, store).map(r => [r.id, r]));
    const mine = records(next, store);
    return (
      mine.length !== held.size ||
      mine.some(r => {
        const other = held.get(r.id);
        return other === undefined || other.updatedAt !== r.updatedAt || other.deletedAt !== r.deletedAt;
      })
    );
  });
}

export function planSync(local: Snapshot, file: RemoteFile | null, { now, deviceId, lastSyncedAt }: SyncContext): SyncPlan {
  if (file === null) {
    if (isEmpty(local)) return { kind: 'nothing' };
    const cutoff = new Date(at(now) - COMPACTION_DAYS * DAY).toISOString();
    const { kept, dropped } = compact(local, cutoff);
    return { kind: 'first-push', push: buildBackup(kept, { exportedAt: now, deviceId, compactedThrough: dropped > 0 ? cutoff : null }) };
  }
  if (isEmpty(local)) return { kind: 'restore', changes: planImport(local, file.snapshot, 'replace', { now }) };
  if (local.garden.find(isLive)?.id !== file.header.gardenId) return { kind: 'different-garden' };

  // 1. Drop what another device deleted and a push has since compacted away.
  const drops = deletedElsewhere(local, file, lastSyncedAt);
  const held = applyChanges(local, drops);
  // 2. The import merge.
  const writes = planImport(held, file.snapshot, 'merge', { now });
  const joined = applyChanges(held, writes);
  // 3. Compaction: this device is about to push, so it drops old tombstones, here and in the file.
  const cutoff = new Date(at(now) - COMPACTION_DAYS * DAY).toISOString();
  const { kept, dropped } = compact(joined, cutoff);
  const tombstoneDeletes = STORE_NAMES.flatMap(store => {
    const stay = new Set(records(kept, store).map(r => r.id));
    return records(joined, store)
      .filter(r => !stay.has(r.id))
      .map(r => ({ store, delete: r.id }) as Change);
  });
  const compactedThrough = (() => {
    const before = file.header.compactedThrough;
    if (dropped === 0 && !compactsFile(file, cutoff)) return before;
    return before !== null && at(before) > at(cutoff) ? before : cutoff;
  })();

  const push = differs(kept, file.header, compactedThrough, file)
    ? buildBackup(kept, { exportedAt: now, deviceId, compactedThrough })
    : null;

  return {
    kind: 'merged',
    changes: [...drops, ...writes, ...tombstoneDeletes],
    push,
    stockChecks: stockChecks(local, file.snapshot, lastSyncedAt),
  };
}

/** Drive's own file still holds tombstones older than the cutoff, which this push would drop. */
const compactsFile = (file: RemoteFile, cutoff: string) =>
  STORE_NAMES.some(store => records(file.snapshot, store).some(r => r.deletedAt !== undefined && at(r.deletedAt) < at(cutoff)));
