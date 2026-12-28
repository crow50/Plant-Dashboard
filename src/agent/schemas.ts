// What the guides API and the MCP tools answer with (issue #282). The OpenAPI document is made from these schemas, and the
// tests check real answers against them, so the document cannot drift from the code.
import { z } from 'zod';
import { LAYERS, LIFECYCLES, STAGES, TASK_KINDS, USES } from '../guides/constants';

const stage = z.enum(STAGES);
const range = z.object({ min: z.number(), max: z.number() });
const months = z.object({ from: z.number().int(), to: z.number().int() }).describe('Inclusive months, 1 to 12. `from` after `to` runs through the new year.');
const zones = z.object({ min: z.string(), max: z.string() }).describe('USDA Hardiness Zones such as "9b".');

/** Whether a person has reviewed a section of the guide, and who and when. `reviewed: false` means drafted from sources, not yet checked. */
export const stamp = z.object({ reviewed: z.boolean(), by: z.string().optional(), on: z.string().optional(), revision: z.number().int().optional() });
export const review = z.object({ facts: stamp, feeding: stamp, companions: stamp });

export const summary = z.object({
  id: z.string(),
  name: z.string(),
  layer: z.enum(LAYERS),
  uses: z.array(z.enum(USES)),
  lifecycle: z.enum(LIFECYCLES),
  sun: z.enum(['full-sun', 'partial-shade', 'full-shade']).optional(),
  zones: zones.optional(),
  reviewedSections: z.number().int().min(0).max(3).describe('How many of the three sections (facts, feeding, companions) a person has reviewed.'),
  revision: z.number().int(),
  page: z.string().describe('The guide in the app, relative to the site.'),
});

export const searchResult = z.object({
  items: z.array(summary),
  total: z.number().int().describe('Guides matching, across all pages.'),
  nextCursor: z.string().nullable().describe('Pass as `cursor` for the next page; null on the last.'),
});

const recurrence = z.object({
  task: z.enum(TASK_KINDS),
  everyDays: z.number().int(),
  window: z.array(months).optional().describe('Only in these months.'),
  byStage: z.partialRecord(stage, z.number().int()).optional().describe('Days between tasks at a stage that differs from `everyDays`.'),
  pausedStages: z.array(stage).optional().describe('Stages with no task of this kind.'),
});

export const feeding = z.object({
  feederClass: z.enum(['light', 'moderate', 'heavy']).optional(),
  reviewed: z.boolean(),
  amountsWithheld: z.boolean().describe('True when the guide has amounts that are not shown because a person has not reviewed the feeding section yet.'),
  reason: z.string().optional(),
  plan: z.array(z.object({ stage, emphasis: z.string(), note: z.string().optional(), amount: z.object({ min: z.number(), max: z.number(), unit: z.string() }).optional() })),
  maxRate: z.object({ amount: z.number(), unit: z.string() }).optional().describe('Most at once, per plant. Only after review.'),
  checkLabel: z.string(),
});

export const care = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  lifecycle: z.enum(LIFECYCLES),
  lifecycleNote: z.string().optional(),
  layer: z.enum(LAYERS),
  uses: z.array(z.enum(USES)),
  sun: z.enum(['full-sun', 'partial-shade', 'full-shade']).optional(),
  soilPh: range.optional(),
  spacingInches: z.number().optional(),
  daysToMaturity: range.optional(),
  chillHours: z.number().optional(),
  zones: zones.optional(),
  minTempF: z.number().optional().describe('The lowest temperature, in Fahrenheit, the plant takes unprotected without harm.'),
  careNotes: z.string().optional(),
  advisory: z.string().optional(),
  schedule: z.array(recurrence),
  plantingWindows: z.array(z.object({ zones, method: z.string(), substrate: z.string().optional(), months })),
  harvest: z.object({ parts: z.array(z.object({ part: z.string(), when: z.string(), how: z.string(), afterHarvest: z.enum(['regrows', 'continues', 'ends-plant']), amountUnit: z.string().optional() })), regrowthAdvice: z.string().optional() }).optional(),
  pests: z.array(z.object({ id: z.string(), name: z.string(), kind: z.enum(['disease', 'pest', 'deficiency']), note: z.string().optional(), prevention: z.string() })),
  feeding,
  review,
  revision: z.number().int(),
  revisedOn: z.string(),
});

const neighbour = z.object({ guideId: z.string(), name: z.string(), reason: z.string(), evidence: z.enum(['documented', 'folk', 'weak']).describe('documented: two independent good sources. weak: one source, or only lower-grade ones. folk: garden lore.') });
export const companions = z.object({
  id: z.string(),
  name: z.string(),
  goodNeighbours: z.array(neighbour),
  keepApart: z.array(neighbour),
  other: z.array(z.object({ name: z.string(), role: z.enum(['good', 'bad']), reason: z.string(), evidence: z.enum(['documented', 'folk', 'weak']) })).describe('Neighbours with no guide of their own, by name.'),
  note: z.string().optional(),
  review: stamp.describe('The companions section.'),
  revision: z.number().int(),
});

export const toxicity = z.object({
  id: z.string(),
  name: z.string(),
  people: z.object({ status: z.enum(['none-found', 'reported']), note: z.string().optional() }),
  pets: z.object({ status: z.enum(['none-found', 'reported']), note: z.string().optional(), animalsCovered: z.array(z.string()).optional().describe('Left out when the sources cover every animal listed.') }),
  statements: z.array(z.object({ label: z.enum(['People', 'Pets']).optional(), text: z.string() })).describe('The words the app shows. Repeat these, not a paraphrase: they never call a plant safe.'),
  confirmIdentity: z.string(),
  review: stamp.describe('The facts section, which holds toxicity.'),
  revision: z.number().int(),
});

export const sources = z.object({
  id: z.string(),
  name: z.string(),
  sources: z.array(z.object({ name: z.string(), url: z.string().optional(), accessed: z.string().optional(), note: z.string().optional(), tier: z.enum(['high', 'middle', 'low']).optional(), derivedFrom: z.string().optional() })),
  review,
  revision: z.number().int(),
  revisedOn: z.string(),
});

export const guide = z.object({ care, companions, toxicity, sources });

export const meta = z.object({
  name: z.string(),
  apiVersion: z.string(),
  appVersion: z.string(),
  dataVersion: z.string().describe('Changes whenever any guide changes.'),
  guideCount: z.number().int(),
  builtOn: z.string(),
  links: z.object({ openapi: z.string(), forAgents: z.string(), mcp: z.string() }),
});

/** The closed list of reasons a request is refused. */
export const ERROR_CODES = ['guide_not_found', 'invalid_parameter', 'invalid_cursor', 'unknown_route', 'method_not_allowed', 'request_too_large', 'invalid_request', 'data_unavailable'] as const;
export const errorBody = z.object({ error: z.object({ code: z.enum(ERROR_CODES), message: z.string(), details: z.array(z.string()).optional() }) });

export type Summary = z.infer<typeof summary>;
export type SearchResult = z.infer<typeof searchResult>;
export type Care = z.infer<typeof care>;
export type Companions = z.infer<typeof companions>;
export type Toxicity = z.infer<typeof toxicity>;
export type Sources = z.infer<typeof sources>;
export type FullGuide = z.infer<typeof guide>;
export type Meta = z.infer<typeof meta>;
export type ErrorCode = (typeof ERROR_CODES)[number];
