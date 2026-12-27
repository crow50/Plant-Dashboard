// Which flag belongs to which fact on a guide page (issue #106). Kept apart from the components so both the page and the marker can use it.
import { guideChecks } from 'virtual:guide-checks';
import type { Check, ReviewSection } from '../guides/truth/review';

/** The fact on the page a flagged field belongs to, or null when no fact shows it (then it is listed at the end of its section). */
export function slotOf(field: string): string | null {
  if (field.startsWith('neighbour:')) return field;
  if (field.startsWith('zones.')) return 'zones';
  if (field.startsWith('soilPh.')) return 'soilPh';
  if (field.startsWith('daysToMaturity.')) return 'maturity';
  if (field.startsWith('tasks.water.')) return 'water';
  if (field.startsWith('tasks.harvest.')) return 'harvest';
  if (field.startsWith('tasks.feed.') || field.startsWith('feed.')) return 'feed';
  const planting = /^plantingWindows\.(\d+)\./.exec(field);
  if (planting) return `planting:${planting[1]}`;
  if (field.startsWith('toxicity.')) return 'toxicity';
  return ['spacing', 'minTempF', 'chillHours', 'sun', 'lifecycle'].includes(field) ? field : null;
}

/** What the page shows a marker for, so a flag with no place is never lost. */
export interface Shown {
  neighbours: ReadonlySet<string>;
  plantings: number;
}

export const placed = (field: string, shown: Shown) => {
  const slot = slotOf(field);
  if (slot === null) return false;
  if (slot.startsWith('neighbour:')) return shown.neighbours.has(slot.slice('neighbour:'.length));
  if (slot.startsWith('planting:')) return Number(slot.slice('planting:'.length)) < shown.plantings;
  return true;
};

export const allChecks = (guideId: string): Check[] => {
  const review = guideChecks[guideId];
  return review ? [...review.checks.core, ...review.checks.feeding, ...review.checks.companions] : [];
};

/** How many flags a section of a guide has. */
export const flagCount = (guideId: string, section: ReviewSection) => guideChecks[guideId]?.checks[section].length ?? 0;

/** Whether any claims were recorded for the guide: when none were, nothing was compared. */
export const wasCompared = (guideId: string) => (guideChecks[guideId]?.compared ?? 0) > 0;


/** Whether a fact has a flag. */
export const isFlagged = (guideId: string, slot: string) => allChecks(guideId).some(c => slotOf(c.field) === slot);


/** The flags a fact carries. */
export const checksFor = (guideId: string, slot: string) => allChecks(guideId).filter(c => slotOf(c.field) === slot);
