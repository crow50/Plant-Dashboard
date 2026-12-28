// The guides, as questions an agent asks (issue #282). One service layer: the JSON API and the MCP server are thin fronts on
// these functions and hold no logic of their own (ADR 0009). Nothing here reads a person's data: the guides are public
// reference data bundled at build time.
import { CONFIRM_SENTENCE, toxicityParagraphs } from '../guides/toxicityText';
import type { BuiltInGuide, Issue } from '../guides/schema';
import type { Care, Companions, ErrorCode, FullGuide, Meta, SearchResult, Sources, Summary, Toxicity } from './schemas';

/** What the build writes to `agent/guides.json`, and what the service works over. */
export interface AgentData {
  meta: { appVersion: string; dataVersion: string; builtOn: string };
  guides: BuiltInGuide[];
  issues: Record<string, Issue>;
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; code: ErrorCode; message: string; details?: string[] };
const ok = <T>(value: T): Outcome<T> => ({ ok: true, value });
const refuse = (code: ErrorCode, message: string, details?: string[]): Outcome<never> => ({ ok: false, code, message, details });

export const API_VERSION = '1';
export const MAX_LIMIT = 50;
export const DEFAULT_LIMIT = 20;
const SECTIONS = ['core', 'feeding', 'companions'] as const;

const stampOf = (guide: BuiltInGuide, section: (typeof SECTIONS)[number]) => {
  const review = guide.reviews[section];
  return review ? { reviewed: true, by: review.by, on: review.on, revision: review.revision } : { reviewed: false };
};
const reviewOf = (guide: BuiltInGuide) => ({ facts: stampOf(guide, 'core'), feeding: stampOf(guide, 'feeding'), companions: stampOf(guide, 'companions') });
const find = (data: AgentData, id: string) => data.guides.find(guide => guide.id === id);
const missing = (id: string) => refuse('guide_not_found', `There is no Plant Guide with the id "${id}". Use search_guides, or GET /api/v1/guides, to find one.`);

export function meta(data: AgentData, appName = 'Plant Dashboard Plant Guides'): Meta {
  return {
    name: appName,
    apiVersion: API_VERSION,
    appVersion: data.meta.appVersion,
    dataVersion: data.meta.dataVersion,
    guideCount: data.guides.length,
    builtOn: data.meta.builtOn,
    links: { openapi: '/api/v1/openapi.json', forAgents: '/for-agents', mcp: '/mcp' },
  };
}

const summarise = (guide: BuiltInGuide): Summary => ({
  id: guide.id,
  name: guide.name,
  layer: guide.layer,
  uses: guide.uses,
  lifecycle: guide.lifecycle,
  ...(guide.sun && { sun: guide.sun }),
  ...(guide.zones && { zones: guide.zones }),
  reviewedSections: SECTIONS.filter(section => guide.reviews[section]).length,
  revision: guide.revision,
  page: `/guides/${guide.id}`,
});

// ---- Search, paged by cursor ----

export interface SearchInput {
  query?: string;
  layer?: string;
  use?: string;
  limit?: number;
  cursor?: string;
}

/** A cursor says where the page begins and which build of the guides it was made from, so one made before a deploy is refused. */
const encodeCursor = (offset: number, version: string) => btoa(JSON.stringify([version, offset])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function decodeCursor(cursor: string, version: string): number | null {
  try {
    const [made, offset] = JSON.parse(atob(cursor.replace(/-/g, '+').replace(/_/g, '/')));
    return made === version && Number.isInteger(offset) && offset >= 0 ? offset : null;
  } catch {
    return null;
  }
}

/** Every word must be found: in the name (best, from its start best of all), or in the use, layer, lifecycle or description. */
function score(guide: BuiltInGuide, words: string[]): number {
  const name = guide.name.toLowerCase();
  const other = [...guide.uses, guide.layer, guide.lifecycle, guide.description ?? ''].join(' ').toLowerCase().replace(/-/g, ' ');
  let total = 0;
  for (const word of words) {
    if (name.startsWith(word) || name.split(/[\s(),-]+/).some(part => part.startsWith(word))) total += 4;
    else if (name.includes(word)) total += 3;
    else if (other.includes(word)) total += 1;
    else return 0;
  }
  return total;
}

export function searchGuides(data: AgentData, input: SearchInput = {}): Outcome<SearchResult> {
  const problems: string[] = [];
  const limit = input.limit ?? DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) problems.push(`limit must be a whole number from 1 to ${MAX_LIMIT}`);
  if (input.query !== undefined && input.query.length > 100) problems.push('query is at most 100 characters');
  const layers = new Set(data.guides.map(guide => guide.layer));
  const uses = new Set(data.guides.flatMap(guide => guide.uses));
  if (input.layer !== undefined && !layers.has(input.layer as never)) problems.push(`layer must be one of: ${[...layers].sort().join(', ')}`);
  if (input.use !== undefined && !uses.has(input.use as never)) problems.push(`use must be one of: ${[...uses].sort().join(', ')}`);
  if (problems.length) return refuse('invalid_parameter', 'A parameter is not valid.', problems);

  let offset = 0;
  if (input.cursor !== undefined) {
    const decoded = decodeCursor(input.cursor, data.meta.dataVersion);
    if (decoded === null) return refuse('invalid_cursor', 'The cursor is not valid, or the guides changed since it was made. Start again without a cursor.');
    offset = decoded;
  }

  const words = (input.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const matches = data.guides
    .filter(guide => (!input.layer || guide.layer === input.layer) && (!input.use || guide.uses.includes(input.use as never)))
    .map(guide => ({ guide, rank: words.length ? score(guide, words) : 1 }))
    .filter(({ rank }) => rank > 0)
    .sort((a, b) => b.rank - a.rank || a.guide.name.localeCompare(b.guide.name) || a.guide.id.localeCompare(b.guide.id));

  const page = matches.slice(offset, offset + limit);
  const next = offset + limit;
  return ok({ items: page.map(({ guide }) => summarise(guide)), total: matches.length, nextCursor: next < matches.length ? encodeCursor(next, data.meta.dataVersion) : null });
}

// ---- One guide ----

export function getCare(data: AgentData, id: string): Outcome<Care> {
  const guide = find(data, id);
  if (!guide) return missing(id);
  const reviewedFeeding = guide.reviews.feeding !== null;
  const plan = Object.entries(guide.feedingPlan ?? {}).map(([stage, step]) => ({
    stage: stage as Care['feeding']['plan'][number]['stage'],
    emphasis: step.emphasis,
    ...(step.note && { note: step.note }),
    // A feeding amount is not shown until a person has reviewed the feeding section (ADR 0002).
    ...(reviewedFeeding && step.amount && { amount: step.amount }),
  }));
  const hasAmounts = guide.maxRate !== undefined || Object.values(guide.feedingPlan ?? {}).some(step => step.amount);
  const amountsWithheld = !reviewedFeeding && hasAmounts;

  return ok({
    id: guide.id,
    name: guide.name,
    ...(guide.description && { description: guide.description }),
    lifecycle: guide.lifecycle,
    ...(guide.lifecycleNote && { lifecycleNote: guide.lifecycleNote }),
    layer: guide.layer,
    uses: guide.uses,
    ...(guide.sun && { sun: guide.sun }),
    ...(guide.soilPh && { soilPh: guide.soilPh }),
    ...(guide.spacing !== undefined && { spacingInches: guide.spacing }),
    ...(guide.daysToMaturity && { daysToMaturity: guide.daysToMaturity }),
    ...(guide.chillHours !== undefined && { chillHours: guide.chillHours }),
    ...(guide.zones && { zones: guide.zones }),
    ...(guide.minTempF !== undefined && { minTempF: guide.minTempF }),
    ...(guide.careNotes && { careNotes: guide.careNotes }),
    ...(guide.advisory && { advisory: guide.advisory }),
    schedule: Object.entries(guide.tasks).map(([task, r]) => ({
      task: task as Care['schedule'][number]['task'],
      everyDays: r.everyDays,
      ...(r.window && { window: Array.isArray(r.window) ? r.window : [r.window] }),
      ...(r.byStage && { byStage: r.byStage }),
      ...(r.pausedStages && { pausedStages: r.pausedStages }),
    })),
    plantingWindows: (guide.plantingWindows ?? []).map(w => ({ zones: w.zones, method: w.method, ...(w.substrate && { substrate: w.substrate }), months: w.months })),
    ...(guide.harvest && { harvest: guide.harvest }),
    pests: (guide.risks ?? []).flatMap(({ issueId, note }) => {
      const issue = data.issues[issueId];
      return issue ? [{ id: issueId, name: issue.name, kind: issue.kind, ...(note && { note }), prevention: issue.prevention }] : [];
    }),
    feeding: {
      ...(guide.feederClass && { feederClass: guide.feederClass }),
      reviewed: reviewedFeeding,
      amountsWithheld,
      ...(amountsWithheld && { reason: 'Feeding amounts are shown only after a person has reviewed the feeding section, and this one has not been reviewed yet.' }),
      plan,
      ...(reviewedFeeding && guide.maxRate && { maxRate: guide.maxRate }),
      checkLabel: 'Always check your product label.',
    },
    review: reviewOf(guide),
    revision: guide.revision,
    revisedOn: guide.revisedOn,
  });
}

export function getCompanions(data: AgentData, id: string): Outcome<Companions> {
  const guide = find(data, id);
  if (!guide) return missing(id);
  const named = (list: BuiltInGuide['companions']) =>
    (list ?? []).map(({ guideId, reason, evidence }) => ({ guideId, name: find(data, guideId)?.name ?? guideId, reason, evidence }));
  return ok({
    id: guide.id,
    name: guide.name,
    goodNeighbours: named(guide.companions),
    keepApart: named(guide.badNeighbours),
    other: (guide.otherNeighbours ?? []).map(({ name, role, reason, evidence }) => ({ name, role, reason, evidence })),
    ...(guide.neighbourNote && { note: guide.neighbourNote }),
    review: stampOf(guide, 'companions'),
    revision: guide.revision,
  });
}

export function getToxicity(data: AgentData, id: string): Outcome<Toxicity> {
  const guide = find(data, id);
  if (!guide) return missing(id);
  const { people, pets } = guide.toxicity ?? { people: { status: 'none-found' as const }, pets: { status: 'none-found' as const } };
  return ok({
    id: guide.id,
    name: guide.name,
    people: { status: people.status, ...(people.status === 'reported' && { note: people.note }) },
    pets: { status: pets.status, ...(pets.status === 'reported' && { note: pets.note }), ...(pets.animals && { animalsCovered: pets.animals }) },
    statements: toxicityParagraphs(guide.toxicity),
    confirmIdentity: CONFIRM_SENTENCE,
    review: stampOf(guide, 'core'),
    revision: guide.revision,
  });
}

export function getSources(data: AgentData, id: string): Outcome<Sources> {
  const guide = find(data, id);
  if (!guide) return missing(id);
  return ok({ id: guide.id, name: guide.name, sources: guide.sources, review: reviewOf(guide), revision: guide.revision, revisedOn: guide.revisedOn });
}

export function getGuide(data: AgentData, id: string): Outcome<FullGuide> {
  const parts = [getCare(data, id), getCompanions(data, id), getToxicity(data, id), getSources(data, id)] as const;
  const [care, companions, toxicity, sources] = parts;
  if (!care.ok) return care;
  if (!companions.ok || !toxicity.ok || !sources.ok) return refuse('data_unavailable', 'The guide could not be read.');
  return ok({ care: care.value, companions: companions.value, toxicity: toxicity.value, sources: sources.value });
}
