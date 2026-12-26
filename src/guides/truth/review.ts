// What a reviewer needs to see of truth finding beside a guide (issue #106): the fields to look at again, and
// the neighbour claims the sources disagree on. Worked out at build time from the claims and the guides, so it
// cannot go out of date. It informs, and never blocks or sets a stamp.
import { discover, type FieldResult, type Flag, type Input, type Source } from './discover.ts';
import { loadInput } from './files.ts';
import { neighbourInput, type NeighbourGuide } from './neighbours.ts';
import { show } from './report.ts';
import { parse } from 'yaml';
import type { LoadConfig } from './files.ts';

export type ReviewSection = 'core' | 'feeding' | 'companions';

export interface Check {
  field: string;
  /** What the guide holds and what the weighted sources say, in words. */
  guide?: string;
  pick?: string;
  flags: Flag[];
  said: { name: string; url?: string; value: string }[];
}

export interface GuideReview {
  /** How many fields have recorded claims: 0 means nothing was compared. */
  compared: number;
  checks: Record<ReviewSection, Check[]>;
}

export const sectionOf = (field: string): ReviewSection =>
  field.startsWith('neighbour:') ? 'companions' : /^(maxRate|feedingPlan|feed\.|tasks\.feed)/.test(field) ? 'feeding' : 'core';

const check = (field: string, o: FieldResult, sources: readonly Source[]): Check => ({
  field,
  ...(o.guideValue !== undefined && { guide: show(o.guideValue, o.unit) }),
  ...(o.pick !== undefined && { pick: show(o.pick, o.unit) }),
  flags: o.flags,
  said: o.voters.map(v => {
    const source = sources.find(s => s.id === v.source)!;
    return { name: source.name, ...(source.url && { url: source.url }), value: show(v.value, o.unit) };
  }),
});

const empty = (): GuideReview => ({ compared: 0, checks: { core: [], feeding: [], companions: [] } });

/** `read` takes a path from the repository root; `slugs` are all the guides, `claimed` those with a claims file. */
export function reviews(slugs: readonly string[], claimed: readonly string[], read: (path: string) => string): Record<string, GuideReview> {
  const out: Record<string, GuideReview> = {};
  const of = (slug: string) => (out[slug] ??= empty());
  const add = (slug: string, entry: Check) => of(slug).checks[sectionOf(entry.field)].push(entry);

  for (const slug of claimed) {
    const { input } = loadInput(slug, read);
    const result = discover(input);
    of(slug).compared = result.objects.length;
    for (const o of result.objects.filter(o => o.flags.length)) add(slug, check(o.id, o, input.sources));
  }

  const config = parse(read('src/data/claims/truth.config.yaml')) as LoadConfig;
  const guides = Object.fromEntries(slugs.map(slug => [slug, parse(read(`src/data/guides/${slug}.yaml`)) as NeighbourGuide]));
  const input: Input = neighbourInput(guides, config);
  // One source is the ordinary case for a neighbour and the guide already marks it weak, so only disagreement is raised.
  for (const o of discover(input).objects.filter(o => new Set(o.voters.map(v => v.value)).size > 1 || o.voters.some(v => v.value === 'both'))) {
    const [a, b] = o.id.split('+');
    if (b.startsWith('other:')) add(a, check(`neighbour:${b.slice(6)}`, o, input.sources));
    else {
      add(a, check(`neighbour:${b}`, o, input.sources));
      add(b, check(`neighbour:${a}`, o, input.sources));
    }
  }
  return out;
}
