// What the screens know about Areas: names, kind presets, ordering and inheritance.
import { isTopLevel } from '../db/nesting';
import { AREA_KINDS, type Area, type AreaKind, type Plant, type SoilOverrides } from '../db/records';

export { AREA_KINDS };

const KINDS: Record<AreaKind, { label: string; sheltered: boolean; heated: boolean }> = {
  bed: { label: 'Bed', sheltered: false, heated: false },
  indoorShelf: { label: 'Indoor shelf', sheltered: true, heated: true },
  // Unheated unless the owner says otherwise.
  greenhouse: { label: 'Greenhouse', sheltered: true, heated: false },
  guild: { label: 'Guild', sheltered: false, heated: false },
  orchard: { label: 'Orchard', sheltered: false, heated: false },
  other: { label: 'Other', sheltered: false, heated: false },
};

export const kindLabel = (kind: AreaKind) => KINDS[kind].label;

/** What a new Area of this kind starts with. The owner can always change it. */
export const kindPreset = (kind: AreaKind) => ({
  sheltered: KINDS[kind].sheltered,
  heated: KINDS[kind].heated,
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

export const byZoneThenName = (areas: readonly Area[]) => (a: Area, b: Area) =>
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

/**
 * Whether rain reaches a Plant's place: the Plant's container says first (a pot can be under cover on an open
 * porch), then the Area (issue #203).
 */
export const shelteredFor = (plant: Pick<Plant, 'container'>, area: Pick<Area, 'sheltered'>) =>
  plant.container?.sheltered ?? area.sheltered;

/** The soil a Plant grows in: the container's own pH and texture first, field by field, then the Area's. */
export function soilFor(plant: Pick<Plant, 'container'>, area: Area, areas: readonly Area[]): SoilOverrides {
  const { ph, texture } = plant.container ?? {};
  return { ...effectiveSoil(area, areas), ...(ph !== undefined && { ph }), ...(texture && { texture }) };
}

/** "1 gallon", "12 inch across": the way a size reads in "1 gallon fabric". */
export function containerSizeText(size: NonNullable<Plant['container']>['size']): string | undefined {
  return size && `${size.amount} ${size.unit}${size.unit === 'inch' || size.unit === 'cm' ? ' across' : ''}`;
}

/** "1 gallon fabric", "in a container", or nothing for a Plant in the ground. */
export function containerText(plant: Pick<Plant, 'container'>): string | undefined {
  if (!plant.container) return undefined;
  const { size, material, note } = plant.container;
  const words = [containerSizeText(size), material, note].filter(Boolean);
  return words.length > 0 ? words.join(' ') : 'in a container';
}

/** What a Plant is called where it is listed: "Aloe vera, 1 gallon fabric". */
export const plantLabel = (plant: Pick<Plant, 'name' | 'container'>) => {
  const container = containerText(plant);
  return container ? `${plant.name}, ${container}` : plant.name;
};
