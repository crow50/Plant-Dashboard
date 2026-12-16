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
import {
  AREA_KINDS,
  NON_TASK_LOG_KINDS,
  STORE_NAMES,
  TASK_STATUSES,
  type Records,
  type StoreName,
} from '../db/records';
import { TASK_KINDS } from '../guides/constants';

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
  { exportedAt, deviceId, compactedThrough = null }: Omit<BackupHeader, 'gardenId' | 'compactedThrough'> & {
    compactedThrough?: string | null;
  },
  chain: readonly Migration[] = MIGRATIONS,
) {
  const [garden] = snapshot.garden;
  if (!garden) throw new Error('There is no Garden to back up');
  return JSON.stringify({
    format: FORMAT,
    schemaVersion: latestVersion(chain),
    exportedAt,
    deviceId,
    compactedThrough,
    gardenId: garden.id,
    ...snapshot,
  });
}

const text = v.pipe(v.string(), v.minLength(1));
const timestamp = v.pipe(v.string(), v.isoTimestamp());
const calendarDate = v.pipe(v.string(), v.isoDate());

// Loose objects: a field this version does not know is kept, so a backup never loses data.
const stored = {
  id: text,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: v.optional(timestamp),
};

const record = <E extends v.ObjectEntries>(entries: E) =>
  v.looseObject({ ...stored, ...entries });

const SCHEMAS: { [S in StoreName]: v.GenericSchema<unknown, Records[S]> } = {
  garden: record({ name: v.string(), hardinessZone: v.string() }),
  area: record({
    name: v.string(),
    kind: v.picklist(AREA_KINDS),
    permacultureZone: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(5))),
    sheltered: v.boolean(),
    heated: v.boolean(),
    parentAreaId: v.optional(v.string()),
    containerSize: v.optional(v.string()),
    containerMaterial: v.optional(v.string()),
    soil: v.optional(
      v.looseObject({ ph: v.optional(v.number()), texture: v.optional(v.string()) }),
    ),
    dismissedPairs: v.array(v.string()),
  }),
  plant: record({}),
  customPlantGuide: record({}),
  task: record({
    plantId: text,
    kind: v.picklist(TASK_KINDS),
    dueDate: calendarDate,
    status: v.picklist(TASK_STATUSES),
    recurrence: v.nullable(
      v.looseObject({ everyDays: v.pipe(v.number(), v.integer(), v.minValue(1)) }),
    ),
    snoozedUntil: v.optional(calendarDate),
    logEntryId: v.optional(v.string()),
  }) as v.GenericSchema<unknown, Records['task']>,
  logEntry: record({
    date: calendarDate,
    kind: v.picklist([...TASK_KINDS, ...NON_TASK_LOG_KINDS]),
    plantId: v.optional(v.string()),
    taskId: v.optional(v.string()),
    supplyId: v.optional(v.string()),
    source: v.optional(v.literal('rain')),
    note: v.optional(v.string()),
  }),
  supply: record({}),
  soilTest: record({}),
};

const HEADER = v.object({
  exportedAt: timestamp,
  deviceId: text,
  compactedThrough: v.nullable(timestamp),
  gardenId: text,
});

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
    return { ok: false, reason: 'not-a-backup', message: "This file isn't a Plant Dashboard backup." };
  }
  if (!isObject(file)) {
    return { ok: false, reason: 'not-a-backup', message: "This file isn't a Plant Dashboard backup." };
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
    return { ok: false, reason: 'not-a-backup', message: "This file isn't a Plant Dashboard backup." };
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
  if (migrated.garden.length !== 1 || migrated.garden[0].id !== header.output.gardenId) {
    return invalid('garden: expected exactly one Garden, the one the header names');
  }

  return { ok: true, header: header.output, snapshot: migrated };
}
