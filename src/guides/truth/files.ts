// Reads a guide's claims, the config and the guide's own values into the input truth finding takes (issue #106).
import { parse } from 'yaml';
import { monthSet, type Claim, type Config, type FieldDef, type Input, type Source, type Value } from './discover.ts';

export interface ClaimsFile {
  guide: string;
  region: { state: string; zone?: string };
  sources: Source[];
  objects: (FieldDef & { path?: string })[];
  claims: Claim[];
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

function guideValue(def: FieldDef & { path?: string }, guide: unknown): Value | undefined {
  if (def.guideValue !== undefined) return def.guideValue;
  if (!def.path) return undefined;
  const found = atPath(guide, def.path);
  if (found === undefined || found === null) return undefined;
  if (def.kind === 'months' && typeof found === 'object' && 'from' in found && 'to' in found) return monthsOf(found as { from: number; to: number });
  return found as Value;
}

export function loadInput(slug: string, read: (path: string) => string): { input: Input; claimsFile: ClaimsFile } {
  const claimsFile = parse(read(`src/data/claims/${slug}.claims.yaml`)) as ClaimsFile;
  if (claimsFile.guide !== slug) throw new Error(`The claims file is for ${claimsFile.guide}, not ${slug}`);
  const config = parse(read('src/data/claims/truth.config.yaml')) as Config;
  const guide = parse(read(`src/data/guides/${slug}.yaml`));
  const objects: FieldDef[] = claimsFile.objects.map(def => {
    const { path: _path, ...rest } = def;
    const value = guideValue(def, guide);
    return { ...rest, ...(value !== undefined && { guideValue: value }) };
  });
  return {
    claimsFile,
    input: { objects, sources: claimsFile.sources, claims: claimsFile.claims, region: claimsFile.region, config },
  };
}
