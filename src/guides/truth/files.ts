// Reads a guide's claims, the config and the guide's own values into the input truth finding takes (issue #106).
//
// A claims file may spell out each source and field, or lean on the guide: a source given by the name it has
// in the guide's `sources` takes its address, date and `derivedFrom` from there, and its tier and region from
// the config's domain table. A field is named by its path in the guide.
import { parse } from 'yaml';
import { EXTERNAL, monthSet, type Claim, type Config, type FieldDef, type Input, type Kind, type Source, type Value } from './discover.ts';

export interface GuideSource {
  name: string;
  url?: string;
  accessed?: string;
  tier?: 'high' | 'middle' | 'low';
  derivedFrom?: string;
}

export interface LoadConfig extends Config {
  domains?: { host: string; tier: string; region: string; publisher?: string }[];
  guideTiers?: Record<string, string>;
}

type Field = FieldDef & { path?: string };
/** A source as a claims file may give it: its name in the guide, or that and what to override. */
type SourceEntry = string | (Partial<Source> & { name: string });

export interface ClaimsFile {
  guide: string;
  region: { state: string; zone?: string };
  /** Spelled out, or a short id for each guide source named. */
  sources: Source[] | Record<string, SourceEntry>;
  objects?: Field[];
  /** Spelled out, or by field then source id. */
  claims: Claim[] | Record<string, Record<string, Value | { value: Value; note: string }>>;
}

/** A value in the guide file by dotted path, where a number in the path indexes a list. */
export function atPath(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => (node === null || typeof node !== 'object' ? undefined : (node as Record<string, unknown>)[key]), root);
}

/** A guide's month range (`{ from, to }`, which wraps the new year) as a set of months. */
export function monthsOf(range: { from: number; to: number }): number[] {
  const months: number[] = [];
  for (let m = range.from; ; m = (m % 12) + 1) {
    months.push(m);
    if (m === range.to) break;
  }
  return monthSet(months);
}

function guideValue(def: Field, guide: unknown): Value | undefined {
  if (def.guideValue !== undefined) return def.guideValue;
  if (!def.path) return undefined;
  const found = atPath(guide, def.path);
  if (found === undefined || found === null) return undefined;
  if (def.kind === 'months' && typeof found === 'object' && 'from' in found && 'to' in found) return monthsOf(found as { from: number; to: number });
  return found as Value;
}

const hostOf = (url: string | undefined) => {
  try {
    return url ? new URL(url).hostname : '';
  } catch {
    return '';
  }
};

/** The guide's own sources, named by short id, with tier and region worked out. */
export function guideSources(entries: Record<string, SourceEntry>, inGuide: readonly GuideSource[], config: LoadConfig): Source[] {
  const named = Object.entries(entries).map(([id, entry]) => {
    const given = typeof entry === 'string' ? { name: entry } : entry;
    const own = inGuide.find(s => s.name === given.name);
    if (!own) throw new Error(`${id}: the guide has no source named "${given.name}"`);
    return { id, given, own };
  });
  return named.map(({ id, given, own }): Source => {
    const host = hostOf(own.url);
    const domain = config.domains?.find(d => host === d.host || host.endsWith(`.${d.host}`));
    const tier = given.tier ?? domain?.tier ?? config.guideTiers?.[own.tier ?? 'low'] ?? 'other';
    const original = own.derivedFrom && (named.find(n => n.own.name === own.derivedFrom)?.id ?? `${EXTERNAL}${own.derivedFrom}`);
    return {
      id,
      name: own.name,
      ...(own.url && { url: own.url }),
      ...(domain?.publisher && { publisher: domain.publisher }),
      tier,
      region: given.region ?? { state: domain?.region ?? 'INT' },
      accessed: given.accessed ?? own.accessed ?? '',
      ...(original && { derivedFrom: original }),
    };
  });
}

const kindOf = (values: Value[]): Kind => (values.every(v => typeof v === 'number') ? 'number' : values.every(v => Array.isArray(v)) ? 'months' : 'category');

export function loadInput(slug: string, read: (path: string) => string): { input: Input; claimsFile: ClaimsFile } {
  const claimsFile = parse(read(`src/data/claims/${slug}.claims.yaml`)) as ClaimsFile;
  if (claimsFile.guide !== slug) throw new Error(`The claims file is for ${claimsFile.guide}, not ${slug}`);
  const config = parse(read('src/data/claims/truth.config.yaml')) as LoadConfig;
  const guide = parse(read(`src/data/guides/${slug}.yaml`)) as { sources: GuideSource[] };

  const sources = Array.isArray(claimsFile.sources) ? claimsFile.sources : guideSources(claimsFile.sources ?? {}, guide.sources, config);
  const claims = Array.isArray(claimsFile.claims)
    ? claimsFile.claims
    : Object.entries(claimsFile.claims ?? {}).flatMap(([object, by]) =>
        Object.entries(by).map(([source, said]): Claim => {
          // A figure worked out from a phrase, such as the middle of a range, says so beside it.
          const noted = typeof said === 'object' && !Array.isArray(said);
          return { source, object, value: noted ? said.value : said, ...(noted && { note: said.note }) };
        }),
      );

  const defined = new Map((claimsFile.objects ?? []).map(o => [o.id, o]));
  // A field claimed but not spelled out is named by its path, and its kind read from the claims.
  for (const claim of claims) {
    if (defined.has(claim.object)) continue;
    const kind = kindOf(claims.filter(c => c.object === claim.object).map(c => c.value));
    defined.set(claim.object, { id: claim.object, kind });
  }
  const objects: FieldDef[] = [...defined.values()].map(def => {
    const { path: _path, ...rest } = def;
    const value = guideValue({ ...def, path: def.path ?? def.id }, guide);
    return { ...rest, ...(value !== undefined && { guideValue: value }) };
  });
  return { claimsFile, input: { objects, sources, claims, region: claimsFile.region, config } };
}
