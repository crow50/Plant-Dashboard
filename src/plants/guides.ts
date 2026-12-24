// What the screens know about Plant Guides: lookup, search and plain words for their fields.
import { plantGuides, retiredGuides } from 'virtual:plant-guides';
import type { Garden, LogKind, Stage, TaskKind } from '../db/records';
import type { BuiltInGuide } from '../guides/schema';

export const guideById = (id: string): BuiltInGuide | undefined => plantGuides.find(g => g.id === id);
export const retiredGuideById = (id: string) => retiredGuides.find(g => g.id === id);

/** Guides whose name or uses contain every word typed, by name. */
export function searchGuides(query: string): BuiltInGuide[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return plantGuides
    .filter(g => {
      const haystack = `${g.name} ${g.uses.join(' ')} ${g.layer}`.toLowerCase();
      return words.every(word => haystack.includes(word));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** 9a, then 9b, then 10a. */
const zoneRank = (zone: string) => parseInt(zone) * 2 + Number(zone.endsWith('b'));

/** Whether a guide covers the Garden's zone: unknown when either side has none. */
export function zoneFit(guide: BuiltInGuide, garden: Pick<Garden, 'hardinessZone'>) {
  if (!guide.zones || !garden.hardinessZone) return 'unknown' as const;
  const rank = zoneRank(garden.hardinessZone);
  return rank >= zoneRank(guide.zones.min) && rank <= zoneRank(guide.zones.max)
    ? ('inside' as const)
    : ('outside' as const);
}

export const STAGE_LABELS: Record<Stage, string> = {
  seedling: 'Seedling',
  vegetative: 'Vegetative',
  flowering: 'Flowering',
  fruiting: 'Fruiting',
  dormant: 'Dormant',
};

export const KIND_LABELS: Record<TaskKind, string> = {
  water: 'Water',
  feed: 'Feed',
  amend: 'Amend the soil',
  harvest: 'Harvest',
  inspect: 'Inspect',
};

export const words = (value: string) => value.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

/** "every 3 days", "every week", "about once a year". */
export function everyText(days: number) {
  if (days === 1) return 'every day';
  if (days === 7) return 'every week';
  if (days >= 360 && days <= 370) return 'once a year';
  if (days % 7 === 0 && days < 60) return `every ${days / 7} weeks`;
  return `every ${days} days`;
}

export const CARE_LABELS: Record<LogKind, string> = {
  water: 'Watered',
  feed: 'Fed',
  amend: 'Amended the soil',
  harvest: 'Harvested',
  inspect: 'Inspected',
  stage: 'Stage change',
  move: 'Moved',
  note: 'Note',
};
