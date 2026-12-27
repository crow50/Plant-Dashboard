// The companion pass's neighbour records (issue #82) scored by truth finding (issue #106). The guides are the
// only record: each neighbour already names its sources, so nothing is copied into a claims file and nothing is
// checked in that would go out of date when a guide changes.
//
// One run covers every pair, so a source that keeps standing alone against others loses weight everywhere.
import type { Claim, FieldDef, Input, Source } from './discover.ts';
import { guideSources, type GuideSource, type LoadConfig } from './files.ts';

export interface Neighbour {
  guideId?: string;
  name?: string;
  role?: 'good' | 'bad';
  sources?: string[];
}
export interface NeighbourGuide {
  sources: GuideSource[];
  companions?: Neighbour[];
  badNeighbours?: Neighbour[];
  otherNeighbours?: Neighbour[];
}

/** A pair of guides is one question whichever side lists it; a neighbour with no guide belongs to the guide naming it. */
export const pairId = (a: string, b: string) => [a, b].sort().join('+');
export const otherId = (guide: string, name: string) => `${guide}+other:${name}`;

export function neighbourInput(guides: Record<string, NeighbourGuide>, config: LoadConfig, region = { state: 'FL' }): Input {
  const said = new Map<string, Map<string, Set<'good' | 'bad'>>>();
  const byName = new Map<string, GuideSource>();
  for (const [slug, guide] of Object.entries(guides)) {
    const lists = [
      ['good', guide.companions],
      ['bad', guide.badNeighbours],
      [undefined, guide.otherNeighbours],
    ] as const;
    for (const [listed, neighbours] of lists) {
      for (const n of neighbours ?? []) {
        const role = listed ?? n.role;
        if (!role) continue;
        const object = n.guideId ? pairId(slug, n.guideId) : otherId(slug, n.name ?? '');
        const speakers = said.get(object) ?? said.set(object, new Map()).get(object)!;
        for (const name of n.sources ?? []) {
          const source = guide.sources.find(s => s.name === name);
          if (!source) continue;
          if (!byName.has(name)) byName.set(name, source);
          (speakers.get(name) ?? speakers.set(name, new Set()).get(name)!).add(role);
        }
      }
    }
  }

  const names = [...byName.keys()].sort();
  const idOf = new Map(names.map((name, i) => [name, `s${i}`]));
  const sources: Source[] = guideSources(Object.fromEntries(names.map(name => [idOf.get(name)!, name])), [...byName.values()], config);
  const objects: FieldDef[] = [...said.keys()].sort().map(id => ({ id, kind: 'category' }));
  const claims: Claim[] = objects.flatMap(({ id }) =>
    // A source that reports both, such as good for one thing and bad for another, says just that.
    [...said.get(id)!].map(([name, roles]) => ({ source: idOf.get(name)!, object: id, value: roles.size > 1 ? 'both' : [...roles][0] })),
  );
  return { objects, sources, claims, region, config };
}
