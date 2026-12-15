// What the screens know about Areas: names, kind presets, ordering and inheritance.
import { isTopLevel } from '../db/nesting';
import { AREA_KINDS, type Area, type AreaKind, type SoilOverrides } from '../db/records';

export { AREA_KINDS };

const KINDS: Record<AreaKind, { label: string; sheltered: boolean; frostFree: boolean }> = {
  bed: { label: 'Bed', sheltered: false, frostFree: false },
  container: { label: 'Container', sheltered: false, frostFree: false },
  indoorShelf: { label: 'Indoor shelf', sheltered: true, frostFree: true },
  // Unheated unless the owner says otherwise.
  greenhouse: { label: 'Greenhouse', sheltered: true, frostFree: false },
  guild: { label: 'Guild', sheltered: false, frostFree: false },
  orchard: { label: 'Orchard', sheltered: false, frostFree: false },
  other: { label: 'Other', sheltered: false, frostFree: false },
};

export const kindLabel = (kind: AreaKind) => KINDS[kind].label;

/** What a new Area of this kind starts with. The owner can always change it. */
export const kindPreset = (kind: AreaKind) => ({
  sheltered: KINDS[kind].sheltered,
  frostFree: KINDS[kind].frostFree,
});

const parentOf = (area: Area, areas: readonly Area[]) =>
  areas.find(candidate => candidate.id === area.parentAreaId);

/** Its own Permaculture Zone, or its parent's. */
export function effectiveZone(area: Area, areas: readonly Area[]): number | undefined {
  return area.permacultureZone ?? parentOf(area, areas)?.permacultureZone;
}

/** Its own soil overrides, field by field over its parent's. */
export function effectiveSoil(area: Area, areas: readonly Area[]): SoilOverrides {
  return { ...parentOf(area, areas)?.soil, ...area.soil };
}

const NO_ZONE = 6;

const byZoneThenName = (areas: readonly Area[]) => (a: Area, b: Area) =>
  (effectiveZone(a, areas) ?? NO_ZONE) - (effectiveZone(b, areas) ?? NO_ZONE) ||
  a.name.localeCompare(b.name);

/** Nearest the house first; Areas with no Zone last; a child follows its parent. */
export function orderAreas(areas: readonly Area[]) {
  const compare = byZoneThenName(areas);
  const tops = areas.filter(area => isTopLevel(area, areas)).sort(compare);
  return tops.map(area => ({
    area,
    children: areas.filter(child => child.parentAreaId === area.id).sort(compare),
  }));
}
