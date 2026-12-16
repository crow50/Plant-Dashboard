// What a Plant Guide holds (issue #46). Built-in guides are checked against this at build time;
// the app imports only the types, so zod stays out of the bundle.
import { z } from 'zod';

export const LIFECYCLES = ['annual', 'biennial', 'perennial'] as const;
export const LAYERS = [
  'canopy',
  'understory',
  'shrub',
  'herbaceous',
  'ground-cover',
  'root',
  'vine',
] as const;
export const USES = [
  'fruit',
  'vegetable',
  'nut',
  'herb',
  'tea',
  'medicinal',
  'spice',
  'nitrogen-fixer',
  'pollinator',
  'biomass',
  'ornamental',
  'fibre',
] as const;
export const STAGES = ['seedling', 'vegetative', 'flowering', 'fruiting', 'dormant'] as const;
export const TASK_KINDS = ['water', 'feed', 'amend', 'harvest', 'inspect'] as const;
export const FEEDER_CLASSES = ['light', 'moderate', 'heavy'] as const;
export const EMPHASES = ['balanced', 'nitrogen', 'phosphorus', 'potassium', 'low-nitrogen'] as const;
/** Mass, volume and count units (issue #45). */
export const UNITS = [
  'g',
  'kg',
  'oz',
  'lb',
  'mL',
  'L',
  'tsp',
  'tbsp',
  'fl oz',
  'cup',
  'qt',
  'gal',
  'each',
] as const;
export const REVIEW_SECTIONS = ['core', 'feeding', 'companions'] as const;

const text = z.string().trim().min(1);
const date = z.iso.date();
const count = z.number().int().positive();
const month = z.number().int().min(1).max(12);
/** Inclusive months; `from` after `to` wraps the new year. */
const monthRange = z.strictObject({ from: month, to: month });

const ordered = <T extends { min: unknown; max: unknown }>(rank: (value: T['min']) => number) =>
  [(range: T) => rank(range.min) <= rank(range.max), 'min is above max'] as const;
const range = z
  .strictObject({ min: z.number(), max: z.number() })
  .refine(...ordered<{ min: number; max: number }>((n) => n));

const zone = z.string().regex(/^(1[0-3]|[1-9])[ab]$/, 'not a Hardiness Zone such as 9b');
/** Orders zones from cold to warm: 9a, then 9b, then 10a. */
const zoneRank = (value: string) => parseInt(value) * 2 + Number(value.endsWith('b'));
const zoneRange = z
  .strictObject({ min: zone, max: zone })
  .refine(...ordered<{ min: string; max: string }>(zoneRank));

const recurrence = z
  .strictObject({
    everyDays: count,
    window: monthRange.optional(),
    /** Days between Tasks per Stage. A Stage it leaves out uses `everyDays`. */
    byStage: z.partialRecord(z.enum(STAGES), count).optional(),
    /** Stages with no Task of this kind, such as no feeding while dormant. Water is never paused. */
    pausedStages: z.array(z.enum(STAGES)).min(1).optional(),
  })
  .refine(
    (r) => !r.pausedStages?.some((stage) => r.byStage?.[stage] !== undefined),
    'a Stage is both paused and given an interval',
  );

const feeding = z.strictObject({
  emphasis: z.enum(EMPHASES),
  amount: z
    .strictObject({ min: z.number().positive(), max: z.number().positive(), unit: z.enum(UNITS) })
    .refine(...ordered<{ min: number; max: number; unit: string }>((n) => n))
    .optional(),
  note: text.optional(),
});

const harvest = z.strictObject({
  parts: z
    .array(
      z.strictObject({
        part: text,
        when: text,
        how: text,
        afterHarvest: z.enum(['regrows', 'continues', 'ends-plant']),
        amountUnit: z.enum(UNITS).optional(),
      }),
    )
    .min(1),
  regrowthAdvice: text.optional(),
});

const neighbour = z.strictObject({
  guideId: text,
  reason: text,
  evidence: z.enum(['documented', 'folk']),
});

/** The shape every Plant Guide shares, built-in or Custom. */
export const guideContent = z.strictObject({
  name: text,
  lifecycle: z.enum(LIFECYCLES),
  lifecycleNote: text.optional(),
  layer: z.enum(LAYERS).optional(),
  uses: z.array(z.enum(USES)).optional(),
  description: text.optional(),
  careNotes: text.optional(),
  sun: z.enum(['full-sun', 'partial-shade', 'full-shade']).optional(),
  soilPh: range.optional(),
  /** Inches between plants. */
  spacing: z.number().positive().optional(),
  daysToMaturity: range.optional(),
  chillHours: z.number().nonnegative().optional(),
  zones: zoneRange.optional(),
  /**
   * Lowest temperature, in Fahrenheit, the plant takes unprotected without harm (issue #46).
   * Cold alerts warn near it (issue #59), so for a plant that is hurt sooner in bloom, it is that.
   */
  minTempF: z.number().optional(),
  plantingWindows: z
    .array(
      z.strictObject({
        zones: zoneRange,
        method: z.enum(['seed', 'transplant', 'cutting', 'division', 'offset']),
        months: monthRange,
      }),
    )
    .optional(),
  /** The Tasks a new Plant starts with. A kind with no entry has no Task. */
  tasks: z.partialRecord(z.enum(TASK_KINDS), recurrence).optional(),
  feederClass: z.enum(FEEDER_CLASSES).optional(),
  /** Per Plant and application. */
  maxRate: z.strictObject({ amount: z.number().positive(), unit: z.enum(UNITS) }).optional(),
  feedingPlan: z.partialRecord(z.enum(STAGES), feeding).optional(),
  harvest: harvest.optional(),
  companions: z.array(neighbour).optional(),
  badNeighbours: z.array(neighbour).optional(),
  /** Neighbours that have no Plant Guide. */
  neighbourNote: text.optional(),
  risks: z.array(z.strictObject({ issueId: text, note: text.optional() })).optional(),
  advisory: text.optional(),
});

const stamp = z.strictObject({ by: text, on: date, revision: count }).nullable();

export const builtInGuide = guideContent.extend({
  layer: z.enum(LAYERS),
  uses: z.array(z.enum(USES)).min(1),
  tasks: guideContent.shape.tasks
    .unwrap()
    .refine((tasks) => Object.keys(tasks).length > 0, 'needs at least one Task default'),
  sources: z
    .array(
      z.strictObject({
        name: text,
        url: z.url().optional(),
        accessed: date.optional(),
        note: text.optional(),
      }),
    )
    .min(1),
  /** Set only by a person, never by a drafting change (issue #57). */
  reviews: z.strictObject({ core: stamp, feeding: stamp, companions: stamp }),
  revision: count,
  revisedOn: date,
});

/** A retired guide keeps its file, so its id is never used again. */
export const tombstone = z.strictObject({
  retired: z.strictObject({ on: date, reason: text, replacedBy: text.optional() }),
});

export const issueDictionary = z.record(
  z.string(),
  z.strictObject({
    name: text,
    kind: z.enum(['disease', 'pest', 'deficiency']),
    description: text,
    prevention: text,
  }),
);

export type GuideContent = z.infer<typeof guideContent>;
export type BuiltInGuide = z.infer<typeof builtInGuide> & { id: string };
export type RetiredGuide = z.infer<typeof tombstone> & { id: string };
export type Issue = z.infer<typeof issueDictionary>[string];

/** What the build bundles. */
export interface GuideData {
  guides: BuiltInGuide[];
  retiredGuides: RetiredGuide[];
  issues: Record<string, Issue>;
}
