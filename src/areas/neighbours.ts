// Who grows well, or badly, next to whom (issues #82, #58). Pure: a guide may list a neighbour on either side,
// a bad neighbour beats a companion, and the pair is the pair of guides, not of Plants.
import type { Plant } from '../db/records';
import type { GuideView } from '../plants/guides';

export type Evidence = 'documented' | 'folk' | 'weak';
export interface Relation {
  kind: 'good' | 'bad';
  reason: string;
  evidence: Evidence;
}
export type GuideOf = (guideId: string) => GuideView | undefined;

/** The same key whichever guide is named first: what an Area stores when a clash is hidden. */
export const pairKey = (a: string, b: string) => [a, b].sort().join('|');

/** What the guides say about two guides: either side may list it, and `badNeighbours` beats `companions`. */
export function relation(a: GuideView | undefined, b: GuideView | undefined): Relation | undefined {
  if (!a || !b || a.id === b.id) return undefined;
  const listed = (from: GuideView, other: GuideView, list: 'badNeighbours' | 'companions') =>
    from[list]?.find(n => n.guideId === other.id);
  const bad = listed(a, b, 'badNeighbours') ?? listed(b, a, 'badNeighbours');
  if (bad) return { kind: 'bad', reason: bad.reason, evidence: bad.evidence };
  const good = listed(a, b, 'companions') ?? listed(b, a, 'companions');
  return good ? { kind: 'good', reason: good.reason, evidence: good.evidence } : undefined;
}

export interface Pair extends Relation {
  key: string;
  /** The two guides, in the order they were met. */
  guides: [GuideView, GuideView];
}

const growing = (plants: readonly Plant[]) => plants.filter(p => !p.removedOn && !p.deletedAt);

/** Every pair of guides growing together in an Area, once each however many Plants there are, clashes first. */
export function pairsIn(plants: readonly Plant[], guideOf: GuideOf): Pair[] {
  const seen = new Map<string, Pair>();
  const here = growing(plants);
  for (let i = 0; i < here.length; i++) {
    for (let j = i + 1; j < here.length; j++) {
      const a = guideOf(here[i].guideId);
      const b = guideOf(here[j].guideId);
      const found = relation(a, b);
      if (!found || !a || !b) continue;
      const key = pairKey(a.id, b.id);
      if (!seen.has(key)) seen.set(key, { key, guides: [a, b], ...found });
    }
  }
  return [...seen.values()].sort((x, y) => Number(y.kind === 'bad') - Number(x.kind === 'bad') || x.key.localeCompare(y.key));
}

export interface Meeting extends Relation {
  key: string;
  other: GuideView;
}

/** What a guide would meet in an Area it is not yet in: one line per other guide there. */
export function meets(guide: GuideView, plants: readonly Plant[], guideOf: GuideOf): Meeting[] {
  const out = new Map<string, Meeting>();
  for (const plant of growing(plants)) {
    const other = guideOf(plant.guideId);
    const found = relation(guide, other);
    if (found && other && !out.has(other.id)) out.set(other.id, { key: pairKey(guide.id, other.id), other, ...found });
  }
  return [...out.values()].sort((x, y) => Number(y.kind === 'bad') - Number(x.kind === 'bad') || x.other.name.localeCompare(y.other.name));
}

/** Does a soil pH sit in the guide's range? Unknown when either is missing. */
export function phFit(guide: Pick<GuideView, 'soilPh'>, ph: number | undefined): 'ok' | 'off' | 'unknown' {
  if (!guide.soilPh || ph === undefined) return 'unknown';
  return ph >= guide.soilPh.min && ph <= guide.soilPh.max ? 'ok' : 'off';
}

/** Folk and weak entries are softer and never say "avoid" (issue #58); weak ones say so (issue #82, pass 2). */
export const wordBad = (evidence: Evidence) => (evidence === 'documented' ? 'poor neighbours' : 'may not get along');
export const wordGood = (evidence: Evidence) => (evidence === 'documented' ? 'support each other' : 'often grown together');
export const evidenceText = (evidence: Evidence) =>
  evidence === 'documented' ? 'documented' : evidence === 'weak' ? 'weak evidence' : 'garden lore';
