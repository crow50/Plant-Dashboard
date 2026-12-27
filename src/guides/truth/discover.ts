// Truth finding for guide facts (issue #106): which value does each field most likely have, and how far
// should each source be trusted, worked out together from conflicting claims.
//
// A CRH-style loop (Li et al., SIGMOD 2014) over a guide's claims: pick each field's value by weighted vote,
// measure each source's distance from those picks, turn that into a reliability, repeat. A source's weight is
// its prior (tier times region fit) times that reliability, and a source that speaks to few fields is held
// near its prior by shrinkage (the role CATD's confidence bound plays in the paper; this is the simple form).
// It informs the reviewer and never sets a stamp. Pure: no clock, no files.
//
// No relative imports with extensions other than .ts, so Node can run this file as it is.

export type Kind = 'number' | 'category' | 'months';
/** A number, a plain choice, or a set of months 1 to 12 (sorted, no repeats). */
export type Value = number | string | number[];

export interface Config {
  tiers: Record<string, number>;
  regionFit: { same: number; neighbouring: number; elsewhere: number };
  neighbours: Record<string, string[]>;
  thresholds: { lowSupport: number; numberTolerance: number };
  loop: { maxRounds: number; confidenceK: number; epsilon: number };
}

export interface Source {
  id: string;
  name: string;
  url?: string;
  publisher?: string;
  tier: string;
  region: { state: string };
  accessed: string;
  /** Declared by hand: this source restates another, so where both speak they are one vote. */
  derivedFrom?: string;
}

export interface FieldDef {
  id: string;
  kind: Kind;
  unit?: string;
  /** What the guide holds today, when the file can say. */
  guideValue?: Value;
  note?: string;
}

export interface Claim {
  source: string;
  object: string;
  value: Value;
  evidence?: string;
  quote?: string;
  note?: string;
}

export interface Input {
  objects: FieldDef[];
  sources: Source[];
  claims: Claim[];
  region: { state: string };
  config: Config;
}

export interface Voter {
  source: string;
  value: Value;
  weight: number;
  agrees: boolean;
}

export interface FieldResult {
  id: string;
  kind: Kind;
  unit?: string;
  guideValue?: Value;
  /** Absent when no source speaks to the field. */
  pick?: Value;
  /** Share of the voters' weight that agrees with the pick, 0 to 1. */
  support?: number;
  /** For numbers the gap between the highest and lowest claim; otherwise the number of different values. */
  spread?: number;
  voters: Voter[];
  /** Claims left out because the source restates another that also speaks to this field. */
  merged: { source: string; into: string }[];
  flags: Flag[];
}

export type Flag = 'no-source' | 'single-source' | 'low-support' | 'differs-from-guide' | 'tied';

export interface SourceResult {
  id: string;
  tier: number;
  regionFit: number;
  /** Tier times region fit. */
  prior: number;
  /** 0 to 1: how well its claims sit with the picks, held toward 1 when it speaks to few fields. */
  reliability: number;
  /** Prior times reliability: what its votes weigh. */
  weight: number;
  /** Fields it counted on (two or more voters). */
  counted: number;
}

export interface Result {
  rounds: number;
  converged: boolean;
  sources: SourceResult[];
  objects: FieldResult[];
}

const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((m, i) => m === b[i]);

/** Months as a sorted set with no repeats. */
export const monthSet = (months: number[]): number[] => [...new Set(months)].sort((a, b) => a - b);

function equal(kind: Kind, a: Value, b: Value, tolerance: number): boolean {
  if (kind === 'number') {
    const [x, y] = [a as number, b as number];
    return Math.abs(x - y) <= tolerance * Math.max(Math.abs(y), 1e-9);
  }
  if (kind === 'months') return sameSet(a as number[], b as number[]);
  return a === b;
}

/** Checks the input and returns its claims with month sets sorted. The input itself is not changed. */
function validate({ objects, sources, claims }: Input): Claim[] {
  const ids = new Set(sources.map(s => s.id));
  if (ids.size !== sources.length) throw new Error('Two sources share an id');
  const fields = new Map(objects.map(o => [o.id, o]));
  if (fields.size !== objects.length) throw new Error('Two fields share an id');
  for (const s of sources) {
    if (s.derivedFrom && !ids.has(s.derivedFrom) && !s.derivedFrom.startsWith(EXTERNAL)) throw new Error(`${s.id} is derived from ${s.derivedFrom}, which is not a source`);
    const seen = new Set([s.id]);
    for (let next = s.derivedFrom; next; next = sources.find(x => x.id === next)?.derivedFrom) {
      if (seen.has(next)) throw new Error(`${s.id} is derived from itself`);
      seen.add(next);
    }
  }
  const spoken = new Set<string>();
  return claims.map(original => {
    const claim = { ...original };
    const field = fields.get(claim.object);
    if (!field) throw new Error(`A claim is about ${claim.object}, which is not a field`);
    if (!ids.has(claim.source)) throw new Error(`A claim is by ${claim.source}, which is not a source`);
    const key = `${claim.source}\0${claim.object}`;
    if (spoken.has(key)) throw new Error(`${claim.source} makes two claims about ${claim.object}`);
    spoken.add(key);
    const { value } = claim;
    if (field.kind === 'number' && !(typeof value === 'number' && Number.isFinite(value))) {
      throw new Error(`${claim.object} takes a number`);
    }
    if (field.kind === 'category' && !(typeof value === 'string' && value.trim())) {
      throw new Error(`${claim.object} takes a plain choice`);
    }
    if (field.kind === 'months') {
      const ok = Array.isArray(value) && value.length > 0 && value.every(m => Number.isInteger(m) && m >= 1 && m <= 12);
      if (!ok) throw new Error(`${claim.object} takes months from 1 to 12`);
      claim.value = monthSet(value as number[]);
    }
    return claim;
  });
}

/** Marks an original that was not itself read: two sources restating it are still one vote. */
export const EXTERNAL = 'external:';

const externalOrigin = (sources: Source[], id: string): string | undefined => {
  let next = sources.find(s => s.id === id)?.derivedFrom;
  while (next && !next.startsWith(EXTERNAL)) next = sources.find(s => s.id === next)?.derivedFrom;
  return next;
};

/** Does `source` restate `other`, directly or through a chain? */
function restates(sources: Source[], source: string, other: string): boolean {
  for (let next = sources.find(s => s.id === source)?.derivedFrom; next; next = sources.find(s => s.id === next)?.derivedFrom) {
    if (next === other) return true;
  }
  return false;
}

export function regionFit(source: Source, guide: { state: string }, config: Config): number {
  if (source.region.state === guide.state) return config.regionFit.same;
  return config.neighbours[guide.state]?.includes(source.region.state) ? config.regionFit.neighbouring : config.regionFit.elsewhere;
}

/** The weighted median: the lowest value at which half the weight has been reached; an even split averages the two. */
export function weightedMedian(points: { value: number; weight: number }[]): number {
  const sorted = [...points].sort((a, b) => a.value - b.value);
  const half = sorted.reduce((sum, p) => sum + p.weight, 0) / 2;
  let running = 0;
  for (let i = 0; i < sorted.length; i++) {
    running += sorted[i].weight;
    if (Math.abs(running - half) < 1e-12 && i + 1 < sorted.length) return (sorted[i].value + sorted[i + 1].value) / 2;
    if (running > half) return sorted[i].value;
  }
  return sorted[sorted.length - 1].value;
}

const jaccardDistance = (a: number[], b: number[]) => {
  const inter = a.filter(m => b.includes(m)).length;
  return 1 - inter / (a.length + b.length - inter);
};

interface Voting {
  field: FieldDef;
  voters: { source: string; value: Value }[];
  merged: { source: string; into: string }[];
}

function pick(field: FieldDef, voters: Voting['voters'], weights: Map<string, number>): { value: Value; tied: boolean } {
  if (field.kind === 'number') {
    return { value: weightedMedian(voters.map(v => ({ value: v.value as number, weight: weights.get(v.source)! }))), tied: false };
  }
  const tally = new Map<string, { value: Value; weight: number }>();
  for (const v of voters) {
    const key = JSON.stringify(v.value);
    tally.set(key, { value: v.value, weight: (tally.get(key)?.weight ?? 0) + weights.get(v.source)! });
  }
  const ranked = [...tally.values()].sort((a, b) => b.weight - a.weight || JSON.stringify(a.value).localeCompare(JSON.stringify(b.value)));
  return { value: ranked[0].value, tied: ranked.length > 1 && Math.abs(ranked[0].weight - ranked[1].weight) < 1e-9 };
}

export function discover(input: Input): Result {
  const claims = validate(input);
  const { objects, sources, region, config } = input;
  const { maxRounds, confidenceK, epsilon } = config.loop;

  const prior = new Map(sources.map(s => {
    const tier = config.tiers[s.tier];
    if (tier === undefined) throw new Error(`${s.id} has tier ${s.tier}, which the config does not list`);
    return [s.id, { tier, fit: regionFit(s, region, config) }] as const;
  }));

  // Who votes on each field: a source that restates another speaking to the same field is merged into it.
  const votings: Voting[] = objects.map(field => {
    const ofField = claims.filter(c => c.object === field.id);
    const merged: Voting['merged'] = [];
    const voters = ofField.flatMap((c, i) => {
      const origin = externalOrigin(sources, c.source);
      const original =
        ofField.find(o => o.source !== c.source && restates(sources, c.source, o.source)) ??
        // Of several copies of one unread original, the first stands for them all.
        (origin ? ofField.slice(0, i).find(o => externalOrigin(sources, o.source) === origin) : undefined);
      if (original) {
        merged.push({ source: c.source, into: original.source });
        return [];
      }
      return [{ source: c.source, value: c.value }];
    });
    return { field, voters, merged };
  });

  const reliability = new Map(sources.map(s => [s.id, 1]));
  const weights = () => new Map(sources.map(s => [s.id, prior.get(s.id)!.tier * prior.get(s.id)!.fit * reliability.get(s.id)!]));
  const counted = new Map(sources.map(s => [s.id, 0]));

  let picks = new Map<string, Value>();
  let rounds = 0;
  let converged = false;
  while (rounds < maxRounds && !converged) {
    rounds++;
    const w = weights();
    const next = new Map<string, Value>();
    // A tied field says nothing about who is right, so it teaches nothing.
    const tiedNow = new Set<string>();
    for (const { field, voters } of votings) {
      if (voters.length === 0) continue;
      const { value, tied } = pick(field, voters, w);
      next.set(field.id, value);
      if (tied) tiedNow.add(field.id);
    }

    // How far each source sits from the picks, on fields two or more sources speak to.
    const distance = new Map(sources.map(s => [s.id, 0]));
    for (const s of sources) counted.set(s.id, 0);
    for (const { field, voters } of votings) {
      if (voters.length < 2 || tiedNow.has(field.id)) continue;
      const chosen = next.get(field.id)!;
      const nums = voters.map(v => v.value as number);
      const range = field.kind === 'number' ? Math.max(...nums) - Math.min(...nums) : 0;
      for (const v of voters) {
        const d =
          field.kind === 'number'
            ? range === 0 ? 0 : Math.abs((v.value as number) - (chosen as number)) / range
            : field.kind === 'months'
              ? jaccardDistance(v.value as number[], chosen as number[])
              : v.value === chosen ? 0 : 1;
        distance.set(v.source, distance.get(v.source)! + d);
        counted.set(v.source, counted.get(v.source)! + 1);
      }
    }

    // CRH: weight is minus the log of the source's share of all the distance. Scaled to the best source.
    const active = sources.filter(s => counted.get(s.id)! > 0);
    const total = active.reduce((sum, s) => sum + distance.get(s.id)!, 0);
    const learned = new Map(active.map(s => [s.id, -Math.log((distance.get(s.id)! + epsilon) / (total + epsilon * active.length))]));
    const best = Math.max(...learned.values(), epsilon);
    for (const s of sources) {
      const n = counted.get(s.id)!;
      const share = n > 0 ? Math.max(learned.get(s.id)!, 0) / best : 1;
      const lambda = n / (n + confidenceK);
      reliability.set(s.id, lambda * share + (1 - lambda));
    }

    converged = [...next].every(([id, value]) => picks.has(id) && JSON.stringify(picks.get(id)) === JSON.stringify(value)) && next.size === picks.size;
    picks = next;
  }

  const w = weights();
  const tolerance = config.thresholds.numberTolerance;
  const results: FieldResult[] = votings.map(({ field, voters, merged }) => {
    const base = { id: field.id, kind: field.kind, ...(field.unit && { unit: field.unit }), ...(field.guideValue !== undefined && { guideValue: field.guideValue }), merged };
    if (voters.length === 0) return { ...base, voters: [], flags: ['no-source'] as Flag[] };
    const { value: chosen, tied } = pick(field, voters, w);
    const rows = voters.map(v => ({ source: v.source, value: v.value, weight: w.get(v.source)!, agrees: equal(field.kind, v.value, chosen, tolerance) }));
    const all = rows.reduce((sum, r) => sum + r.weight, 0);
    const support = rows.filter(r => r.agrees).reduce((sum, r) => sum + r.weight, 0) / all;
    const spread =
      field.kind === 'number'
        ? Math.max(...voters.map(v => v.value as number)) - Math.min(...voters.map(v => v.value as number))
        : new Set(voters.map(v => JSON.stringify(v.value))).size;
    const flags: Flag[] = [];
    if (voters.length < 2) flags.push('single-source');
    if (support < config.thresholds.lowSupport) flags.push('low-support');
    if (field.guideValue !== undefined && !equal(field.kind, field.guideValue, chosen, tolerance)) flags.push('differs-from-guide');
    if (tied) flags.push('tied');
    return { ...base, pick: chosen, support, spread, voters: rows, flags };
  });

  return {
    rounds,
    converged,
    sources: sources.map(s => ({
      id: s.id,
      tier: prior.get(s.id)!.tier,
      regionFit: prior.get(s.id)!.fit,
      prior: prior.get(s.id)!.tier * prior.get(s.id)!.fit,
      reliability: reliability.get(s.id)!,
      weight: w.get(s.id)!,
      counted: counted.get(s.id)!,
    })),
    objects: results,
  };
}
