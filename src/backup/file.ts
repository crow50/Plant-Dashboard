// The backup file (issue #54): one minified JSON object, shared with the Drive sync file. Reading
// it is parse, check the version, migrate, validate every record; nothing is written from here.
import * as v from 'valibot';
import {
  latestVersion,
  MIGRATIONS,
  migrateSnapshot,
  type Migration,
  type Snapshot,
} from '../db/migrations';
import { brokenLinks } from '../db/nesting';
import { STORE_NAMES, type StoreName } from '../db/records';
import { SCHEMAS, text, timestamp } from './schemas';

export const FORMAT = 'plant-dashboard';

export interface BackupHeader {
  /** When the file was written, ISO 8601. */
  exportedAt: string;
  deviceId: string;
  /** Tombstones older than this were dropped by a sync; null until one has. */
  compactedThrough: string | null;
  gardenId: string;
}

export type ParseResult =
  | { ok: true; header: BackupHeader; snapshot: Snapshot }
  | { ok: false; reason: 'not-a-backup' | 'old-version' | 'update-required' | 'invalid'; message: string };

export function buildBackup(
  snapshot: Snapshot,
  { exportedAt, deviceId, compactedThrough = null }: Pick<BackupHeader, 'exportedAt' | 'deviceId'> & { compactedThrough?: string | null },
) {
  // Records can be left with no live Garden (issue #135). A file holds exactly one, so they are
  // saved with a stand-in, and restoring the file brings them back.
  const garden = snapshot.garden.find(g => !g.deletedAt) ?? {
    id: crypto.randomUUID(),
    createdAt: exportedAt,
    updatedAt: exportedAt,
    name: 'My Garden',
    hardinessZone: '',
  };
  return JSON.stringify({
    format: FORMAT,
    schemaVersion: latestVersion(MIGRATIONS),
    exportedAt,
    deviceId,
    // Export never drops a tombstone, so it says null. A sync push (`sync/plan`) drops the old ones and says how far back.
    compactedThrough,
    gardenId: garden.id,
    ...snapshot,
    garden: [garden],
  });
}

const HEADER = v.object({
  exportedAt: timestamp,
  deviceId: text,
  compactedThrough: v.nullable(timestamp),
  gardenId: text,
});

const notABackup: ParseResult = {
  ok: false,
  reason: 'not-a-backup',
  message: "This file isn't a Plant Dashboard backup.",
};

const invalid = (message: string): ParseResult => ({ ok: false, reason: 'invalid', message });

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function describeIssue(store: StoreName, issue: v.BaseIssue<unknown>) {
  const path = (issue.path ?? []).map(item => item.key);
  const [first, ...rest] = path;
  const where = typeof first === 'number' ? [`record ${first + 1}`, ...rest] : path;
  return `${store}: ${[...where, issue.message].join(', ')}`;
}

/** The first problem in a store's records, or null when they are all sound. */
function firstProblem<S extends StoreName>(store: S, records: unknown[]) {
  const result = v.safeParse(v.array(SCHEMAS[store]), records);
  if (!result.success) return describeIssue(store, result.issues[0]);
  const seen = new Set<string>();
  for (const [index, { id }] of result.output.entries()) {
    if (seen.has(id)) return `${store}: record ${index + 1} has the same id as an earlier record`;
    seen.add(id);
  }
  return null;
}

export function parseBackup(raw: string, chain: readonly Migration[] = MIGRATIONS): ParseResult {
  let file: unknown;
  try {
    file = JSON.parse(raw);
  } catch {
    return notABackup;
  }
  if (!isObject(file)) {
    return notABackup;
  }
  if (!('format' in file)) {
    return {
      ok: false,
      reason: 'old-version',
      message:
        'This file is from the old version of Plant Dashboard, which this version cannot import.',
    };
  }
  if (file.format !== FORMAT) {
    return notABackup;
  }

  const { schemaVersion } = file;
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return invalid('schemaVersion: expected a whole number from 1');
  }
  if (schemaVersion > latestVersion(chain)) {
    return {
      ok: false,
      reason: 'update-required',
      message: 'This backup was made by a newer version of the app. Update the app, then try again.',
    };
  }

  const header = v.safeParse(HEADER, file);
  if (!header.success) {
    const [issue] = header.issues;
    return invalid(`header: ${(issue.path ?? []).map(item => item.key).join(', ')}: ${issue.message}`);
  }

  for (const store of STORE_NAMES) {
    if (!Array.isArray(file[store])) return invalid(`${store}: expected a list of records`);
  }
  const migrated = migrateSnapshot(
    Object.fromEntries(STORE_NAMES.map(store => [store, file[store]])) as unknown as Snapshot,
    schemaVersion,
    chain,
  );

  for (const store of STORE_NAMES) {
    const problem = firstProblem(store, migrated[store]);
    if (problem) return invalid(problem);
  }
  const [misplaced] = brokenLinks(migrated.area);
  if (misplaced) {
    const at = migrated.area.indexOf(misplaced) + 1;
    return invalid(`area: record ${at}, Areas nest only one level deep, never inside themselves`);
  }
  if (migrated.garden.length !== 1 || migrated.garden[0].id !== header.output.gardenId) {
    return invalid('garden: expected exactly one Garden, the one the header names');
  }

  return { ok: true, header: header.output, snapshot: migrated };
}
