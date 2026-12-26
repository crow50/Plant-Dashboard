// What a Plant Guide holds (issue #46). Built-in guides are checked against this at build time;
// the app imports only the types, so zod stays out of the bundle.
import { z } from 'zod';

import {
  ANIMALS,
  EMPHASES,
  FEEDER_CLASSES,
  LAYERS,
  PLANTING_METHODS,
  SUBSTRATES,
  LIFECYCLES,
  STAGES,
  TASK_KINDS,
  UNITS,
  USES,
} from './constants.ts';
import { pausedAndTimed } from './recurrence.ts';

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

/** One seasonal window, or two or more (issue #213): lion's mane fruits in spring and again in fall. */
const seasonWindows = z.union([monthRange, z.array(monthRange).min(2)]);

const recurrence = z
  .strictObject({
    everyDays: count,
    window: seasonWindows.optional(),
    /** Days between Tasks per Stage. A Stage it leaves out uses `everyDays`. */
    byStage: z.partialRecord(z.enum(STAGES), count).optional(),
    /** Stages with no Task of this kind, such as no feeding while dormant. Water is never paused. */
    pausedStages: z.array(z.enum(STAGES)).min(1).optional(),
  })
  .refine((r) => !pausedAndTimed(r), 'a Stage is both paused and given an interval');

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

/** Evidence for a neighbour (#106 trust tiers): documented = two independent high-tier sources; weak = one source,
 * or only lower-tier sources (books, seed companies, blogs), shown with a flag; folk = garden lore. */
const evidence = z.enum(['documented', 'folk', 'weak']);
/** Weight from the trust tiers, 0 to 1 (high 1.0, middle 0.5, low 0.3), when the record has it. */
const weight = z.number().min(0).max(1);
const neighbour = z.strictObject({
  guideId: text,
  reason: text,
  evidence,
  weight: weight.optional(),
  sources: z.array(text).min(1).optional(),
});
/** A good or bad neighbour that has no Plant Guide, recorded by name (issue #82). */
const otherNeighbour = z.strictObject({
  name: text,
  role: z.enum(['good', 'bad']),
  reason: text,
  evidence,
  weight: weight.optional(),
  sources: z.array(text).min(1).optional(),
});

/** A guide records what is reported, and never that a plant is safe (issue #128). */
const CALLED_SAFE = /\b(?:non|not)[\s-]+(?:known\s+to\s+be\s+)?(?:toxic|poisonous)\b|\bharmless\b/i;
const noneFound = z.strictObject({ status: z.literal('none-found') });
const reported = z.strictObject({
  status: z.literal('reported'),
  note: text.refine((note) => !CALLED_SAFE.test(note), 'never say a plant is not toxic'),
});
/** The animals the sources cover; left out when they cover all of them. */
const animals = z.array(z.enum(ANIMALS)).min(1).optional();
const toxicity = z.strictObject({
  people: z.discriminatedUnion('status', [noneFound, reported]),
  pets: z.discriminatedUnion('status', [
    noneFound.extend({ animals }),
    reported.extend({ animals }),
  ]),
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
      z
        .strictObject({
          zones: zoneRange,
          method: z.enum(PLANTING_METHODS),
          /** What it is inoculated into: required for the inoculate method and only for it (issue #212). */
          substrate: z.enum(SUBSTRATES).optional(),
          months: monthRange,
        })
        .refine((w) => (w.method === 'inoculate') === (w.substrate !== undefined), 'inoculate needs a substrate, and only inoculate has one'),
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
  /** Good or bad neighbours that have no Plant Guide, by name. */
  otherNeighbours: z.array(otherNeighbour).optional(),
  /** Neighbours that have no Plant Guide. */
  neighbourNote: text.optional(),
  risks: z.array(z.strictObject({ issueId: text, note: text.optional() })).optional(),
  advisory: text.optional(),
  /** Built-in guides must have it (check.ts). */
  toxicity: toxicity.optional(),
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
        /** Trust tier (#106): high = extension or peer-reviewed; middle = books, seed companies; low = blogs. */
        tier: z.enum(['high', 'middle', 'low']).optional(),
        /** Set when this source restates another (a copy): the name of the original. Counts once (PROV wasDerivedFrom). */
        derivedFrom: text.optional(),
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
