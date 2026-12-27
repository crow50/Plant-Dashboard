// What the screens know about Plant Guides: lookup, search and plain words for their fields.
import { format, parseISO } from 'date-fns';
import { plantGuides, retiredGuides } from 'virtual:plant-guides';
import type { CustomPlantGuide, Garden, LogKind, Recurrence, Stage, TaskKind } from '../db/records';
import type { PLANTING_METHODS, SUBSTRATES } from '../guides/constants';
import type { BuiltInGuide, GuideContent } from '../guides/schema';

type PlantingMethod = (typeof PLANTING_METHODS)[number];
type Substrate = (typeof SUBSTRATES)[number];

/** A built-in guide, or a Custom one dressed the same way so every screen reads either (issue #158). */
export type GuideView = BuiltInGuide & { custom?: true; archived?: boolean };

export const guideById = (id: string): BuiltInGuide | undefined => plantGuides.find(g => g.id === id);

/** A Custom Plant Guide as a guide view: no sources, no reviews (it is the owner's own), nothing invented. */
export function customView(record: CustomPlantGuide): GuideView {
  const { content } = record;
  return {
    ...content,
    id: record.id,
    layer: content.layer ?? 'herbaceous',
    uses: content.uses ?? [],
    tasks: content.tasks ?? {},
    sources: [],
    reviews: { core: null, feeding: null, companions: null },
    revision: 0,
    revisedOn: record.updatedAt.slice(0, 10),
    custom: true,
    ...(record.archived && { archived: true }),
  } as GuideView;
}

/** Built-in guides first, then the owner's. A Plant keeps working with a guide archived or gone from the list. */
export const lookupWith =
  (custom: readonly CustomPlantGuide[]) =>
  (id: string): GuideView | undefined => {
    const own = custom.find(g => g.id === id && !g.deletedAt);
    return guideById(id) ?? (own && customView(own));
  };
export const retiredGuideById = (id: string) => retiredGuides.find(g => g.id === id);

/** Guides whose name or uses contain every word typed, by name. */
export function searchGuides(query: string, custom: readonly CustomPlantGuide[] = []): GuideView[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const own = custom.filter(g => !g.deletedAt && !g.archived).map(customView);
  return [...plantGuides, ...own]
    .filter(g => {
      const haystack = `${g.name} ${g.uses.join(' ')} ${g.layer}`.toLowerCase();
      return words.every(word => haystack.includes(word));
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** 9a, then 9b, then 10a. */
const zoneRank = (zone: string) => parseInt(zone) * 2 + Number(zone.endsWith('b'));

/** Whether a guide covers the Garden's zone: unknown when either side has none. */
export function zoneFit(guide: GuideView, garden: Pick<Garden, 'hardinessZone'>) {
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

/** The tags under a plant's name, layer first: "Vine · Tea · Nitrogen fixer". One line for the list, Add a Plant and the guide page. */
export const tagLine = (guide: Pick<GuideView, 'layer' | 'uses'>) => [words(guide.layer), ...guide.uses.map(words)].join(' · ');

/**
 * An interval in the largest unit it comes to evenly (issue #189): "every 3 days", "every 2 weeks",
 * "every month", "every 4 months", "once a year", "every 2 years". Anything else stays in days.
 */
export function everyText(days: number) {
  if (days === 1) return 'every day';
  if (days === 7) return 'every week';
  if (days >= 360 && days <= 370) return 'once a year';
  const years = Math.round(days / 365);
  if (years >= 2 && Math.abs(days - years * 365) <= 5) return `every ${years} years`;
  if (days % 7 === 0 && days < 60) return `every ${days / 7} weeks`;
  if (days % 30 === 0 && days <= 330) return days === 30 ? 'every month' : `every ${days / 30} months`;
  return `every ${days} days`;
}

/** Spacing is kept in inches; from 3 feet up it reads in feet: "8 in", "4 ft", "4 ft 6 in", "40 ft". */
export function spacingText(inches: number) {
  if (inches < 36) return `${inches} in`;
  const feet = Math.floor(inches / 12);
  const rest = Math.round((inches - feet * 12) * 10) / 10;
  return rest === 0 ? `${feet} ft` : `${feet} ft ${rest} in`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthRangeText = ({ from, to }: { from: number; to: number }) => (from === to ? MONTHS[from - 1] : `${MONTHS[from - 1]} to ${MONTHS[to - 1]}`);

/** "in Mar to May and Oct to Nov": the months a Task is held to (issue #213), or nothing when it has none. */
export function seasonText(window: Recurrence['window']): string {
  if (window === undefined) return '';
  const ranges = Array.isArray(window) ? window : [window];
  return ` in ${ranges.map(monthRangeText).join(' and ')}`;
}

const METHOD_TEXT: Record<PlantingMethod, string> = {
  seed: 'sow seed',
  transplant: 'transplant',
  cutting: 'take cuttings',
  division: 'divide',
  offset: 'plant offsets',
  inoculate: 'inoculate',
};
const SUBSTRATE_TEXT: Record<Substrate, string> = {
  logs: 'logs',
  straw: 'straw',
  'wood-chips': 'wood chips',
  'sawdust-blocks': 'sawdust blocks',
};

/** "Dec to Feb: inoculate logs", "Mar to May: sow seed" (issue #212). */
export function plantingText(window: NonNullable<GuideContent['plantingWindows']>[number]): string {
  const what = window.substrate ? `${METHOD_TEXT[window.method]} ${SUBSTRATE_TEXT[window.substrate]}` : METHOD_TEXT[window.method];
  return `${monthRangeText(window.months)}: ${what}`;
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

/** The content of a built-in guide as an editable copy: its own fields, none of the record's (reviews, sources, revision). */
export function copyContent(guideId: string): { content: GuideContent; revision: number } | undefined {
  const guide = guideById(guideId);
  if (!guide) return undefined;
  const { id: _id, reviews: _r, revision, revisedOn: _on, sources: _s, ...content } = guide;
  return { content, revision };
}

export const SECTIONS = ['core', 'feeding', 'companions'] as const;
export type Section = (typeof SECTIONS)[number];
export const SECTION_LABELS: Record<Section, string> = { core: 'Facts', feeding: 'Feeding', companions: 'Companions' };

/** Who has checked a section of a guide, in words. */
export function stampText(guide: GuideView, section: Section): string {
  if (guide.custom) return 'Your own guide';
  const s = guide.reviews[section];
  return s ? `Reviewed by ${s.by} on ${format(parseISO(s.on), 'PP')}` : 'Not reviewed yet';
}

/** How many of a built-in guide's sections a person has reviewed. */
export const reviewedCount = (guide: BuiltInGuide) => SECTIONS.filter(section => guide.reviews[section]).length;

/** How far a built-in guide's sign-off has got (issue #221). */
export function signOff(guide: BuiltInGuide): 'none' | 'part' | 'all' {
  const signed = reviewedCount(guide);
  return signed === 0 ? 'none' : signed === SECTIONS.length ? 'all' : 'part';
}

/** The short facts of a guide, as term and value. A fact the guide does not have is left undefined. */
export function factRows(guide: GuideView, layer: string | undefined = guide.layer): [string, string | undefined][] {
  return [
    ['Lifecycle', words(guide.lifecycle)],
    ['Layer', layer && words(layer)],
    ['Sun', guide.sun && words(guide.sun)],
    ['Soil pH', guide.soilPh && `${guide.soilPh.min} to ${guide.soilPh.max}`],
    ['Spacing', guide.spacing !== undefined ? spacingText(guide.spacing) : undefined],
    ['Days to maturity', guide.daysToMaturity && `${guide.daysToMaturity.min} to ${guide.daysToMaturity.max}`],
    ['Hardiness Zones', guide.zones && `${guide.zones.min} to ${guide.zones.max}`],
    ['Lowest temperature', guide.minTempF !== undefined ? `${guide.minTempF}°F` : undefined],
  ];
}
