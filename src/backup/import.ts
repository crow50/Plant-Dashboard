// What an import offers, as pure logic (issue #54). The changes it makes come from `db/merge`.
import type { ImportMode } from '../db/merge';
import type { Snapshot } from '../db/migrations';
import { STORE_NAMES, type Change, type StoreName, type StoredRecord } from '../db/records';

/** A file older than this cannot be merged: tombstones compacted since could let deletions resurface. */
export const MERGE_WINDOW_DAYS = 90;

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

/** Merge is the default wherever it is offered. */
export const defaultMode = (choices: ImportChoices): ImportMode =>
  choices.kind === 'same-garden' && choices.canMerge ? 'merge' : 'replace';

export const sameChoices = (a: ImportChoices, b: ImportChoices) =>
  a.kind === b.kind &&
  (a.kind !== 'same-garden' || a.canMerge === (b as typeof a).canMerge);

/** How many live records an import wrote. */
export const importedCount = (changes: Change[]) =>
  changes.filter(change => 'put' in change && !change.put.deletedAt).length;
