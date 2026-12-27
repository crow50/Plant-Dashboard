// One schema per store (issue #52). The type annotation makes the compiler reject a schema that
// has fallen behind its record type, so a new required field has to be validated here.
import * as v from 'valibot';
import {
  AREA_KINDS,
  CONTAINER_MATERIALS,
  CONTAINER_UNITS,
  LOCATION_SOURCES,
  NON_TASK_LOG_KINDS,
  REMOVAL_REASONS,
  SOIL_METHODS,
  SUPPLY_CATEGORIES,
  TASK_STATUSES,
  type Records,
  type StoreName,
} from '../db/records';
import { FEEDER_CLASSES, LAYERS, LIFECYCLES, STAGES, TASK_KINDS, USES } from '../guides/constants';
import type { GuideContent } from '../guides/schema';
import { pausedAndTimed } from '../guides/recurrence';
import { UNITS } from '../supplies/units';

export const text = v.pipe(v.string(), v.minLength(1));
export const timestamp = v.pipe(v.string(), v.isoTimestamp());
const calendarDate = v.pipe(v.string(), v.isoDate());

// Loose objects: a field this version does not know is kept, so a backup never loses data.
const stored = {
  id: text,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: v.optional(timestamp),
};

const days = v.pipe(v.number(), v.integer(), v.minValue(1));
const month = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(12));
const stage = v.picklist(STAGES);

// The same rules a Plant Guide's recurrence is held to (`guides/schema.ts`).
const recurrence = v.pipe(
  v.looseObject({
    everyDays: days,
    window: v.optional(
      v.union([
        v.looseObject({ from: month, to: month }),
        v.pipe(v.array(v.looseObject({ from: month, to: month })), v.minLength(2)),
      ]),
    ),
    byStage: v.optional(v.record(stage, days)),
    pausedStages: v.optional(v.pipe(v.array(stage), v.minLength(1))),
  }),
  v.check(r => !pausedAndTimed(r), 'a Stage is both paused and given an interval'),
);

// What a Custom Plant Guide must hold to be usable; the rest of a guide is kept as written (loose).
const guideContent = v.looseObject({
  name: text,
  lifecycle: v.picklist(LIFECYCLES),
  layer: v.optional(v.picklist(LAYERS)),
  uses: v.optional(v.array(v.picklist(USES))),
  minTempF: v.optional(v.number()),
  spacing: v.optional(v.pipe(v.number(), v.gtValue(0))),
  feederClass: v.optional(v.picklist(FEEDER_CLASSES)),
  tasks: v.optional(v.record(v.picklist(TASK_KINDS), recurrence)),
});

const stockAmount = v.pipe(v.number(), v.finite(), v.minValue(0));
const percent = v.pipe(v.number(), v.minValue(0), v.maxValue(100));

const record = <E extends v.ObjectEntries>(entries: E) =>
  v.looseObject({ ...stored, ...entries });

export const SCHEMAS: { [S in StoreName]: v.GenericSchema<unknown, Records[S]> } = {
  garden: record({
    name: v.string(),
    hardinessZone: v.string(),
    zipCode: v.optional(v.string()),
    lat: v.optional(v.pipe(v.number(), v.minValue(-90), v.maxValue(90))),
    lon: v.optional(v.pipe(v.number(), v.minValue(-180), v.maxValue(180))),
    locationSource: v.optional(v.picklist(LOCATION_SOURCES)),
  }),
  area: record({
    name: v.string(),
    kind: v.picklist(AREA_KINDS),
    permacultureZone: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(5))),
    sheltered: v.boolean(),
    heated: v.boolean(),
    parentAreaId: v.optional(v.string()),
    soil: v.optional(
      v.looseObject({ ph: v.optional(v.number()), texture: v.optional(v.string()) }),
    ),
    dismissedPairs: v.array(v.string()),
  }),
  plant: record({
    guideId: text,
    areaId: text,
    name: text,
    stage,
    layer: v.optional(v.picklist(LAYERS)),
    addedOn: calendarDate,
    removedOn: v.optional(calendarDate),
    removalReason: v.optional(v.picklist(REMOVAL_REASONS)),
    container: v.optional(
      v.looseObject({
        size: v.optional(
          v.looseObject({ amount: v.pipe(v.number(), v.integer(), v.minValue(1)), unit: v.picklist(CONTAINER_UNITS) }),
        ),
        material: v.optional(v.picklist(CONTAINER_MATERIALS)),
        note: v.optional(v.string()),
        sheltered: v.optional(v.boolean()),
        ph: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(14))),
        texture: v.optional(v.string()),
      }),
    ),
  }),
  customPlantGuide: record({
    content: v.custom<GuideContent>(
      value => v.safeParse(guideContent, value).success,
      'not a Plant Guide',
    ),
    archived: v.optional(v.boolean()),
    copiedFrom: v.optional(v.looseObject({ guideId: text, revision: v.pipe(v.number(), v.integer()) })),
  }),
  task: record({
    plantId: text,
    kind: v.picklist(TASK_KINDS),
    dueDate: calendarDate,
    status: v.picklist(TASK_STATUSES),
    recurrence: v.nullable(recurrence),
    snoozedUntil: v.optional(calendarDate),
    logEntryId: v.optional(v.string()),
  }),
  logEntry: record({
    date: calendarDate,
    kind: v.picklist([...TASK_KINDS, ...NON_TASK_LOG_KINDS]),
    plantId: v.optional(v.string()),
    taskId: v.optional(v.string()),
    supplyId: v.optional(v.string()),
    source: v.optional(v.literal('rain')),
    note: v.optional(v.string()),
    part: v.optional(v.string()),
    amount: v.optional(v.pipe(v.number(), v.finite(), v.gtValue(0))),
    unit: v.optional(v.picklist(UNITS)),
    drawn: v.optional(
      v.looseObject({ amount: v.pipe(v.number(), v.finite(), v.gtValue(0)), unit: v.picklist(UNITS) }),
    ),
    stockDrawn: v.optional(stockAmount),
    shortfall: v.optional(v.pipe(v.number(), v.finite(), v.gtValue(0))),
    shortfallDismissed: v.optional(v.boolean()),
  }),
  supply: record({
    name: v.string(),
    category: v.picklist(SUPPLY_CATEGORIES),
    unit: v.picklist(UNITS),
    quantity: stockAmount,
    density: v.optional(v.pipe(v.number(), v.finite(), v.gtValue(0))),
    npk: v.optional(v.looseObject({ n: percent, p: percent, k: percent })),
    lowStockThreshold: v.optional(stockAmount),
    purchaseDate: v.optional(calendarDate),
    expiryDate: v.optional(calendarDate),
  }),
  soilTest: record({
    areaId: text,
    date: calendarDate,
    ph: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(14))),
    nitrogenPpm: v.optional(v.pipe(v.number(), v.finite(), v.minValue(0))),
    phosphorusPpm: v.optional(v.pipe(v.number(), v.finite(), v.minValue(0))),
    potassiumPpm: v.optional(v.pipe(v.number(), v.finite(), v.minValue(0))),
    organicMatter: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(100))),
    texture: v.optional(v.string()),
    method: v.picklist(SOIL_METHODS),
    lab: v.optional(v.string()),
    note: v.optional(v.string()),
  }),
};
