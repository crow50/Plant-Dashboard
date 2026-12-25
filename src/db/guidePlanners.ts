// Custom Plant Guide commands as pure planners (issue #158).
import { FEEDER_CLASSES, LAYERS, LIFECYCLES, TASK_KINDS, USES } from '../guides/constants';
import type { GuideContent } from '../guides/schema';
import type { PlanContext } from './planners';
import type { Change, CustomPlantGuide, Plant } from './records';

// Limits that suit a garden: a typo such as 280 for 28 °F, or 99999 days, is refused rather than kept (issue #182).
const MIN_TEMP_F = -60;
const MAX_TEMP_F = 130;
const MAX_EVERY_DAYS = 3650;
const MAX_SPACING_IN = 1200;

/** The owner's guide must be usable: a name, a lifecycle, and care intervals that are whole days. */
export function checkGuideContent(content: GuideContent) {
  if (!content.name?.trim()) throw new Error('A guide needs a name');
  if (!LIFECYCLES.includes(content.lifecycle)) throw new Error('Choose annual, biennial or perennial');
  if (content.layer !== undefined && !LAYERS.includes(content.layer)) throw new Error('That is not a Layer');
  if (content.uses?.some(use => !USES.includes(use))) throw new Error('That is not a use');
  if (content.feederClass !== undefined && !FEEDER_CLASSES.includes(content.feederClass)) {
    throw new Error('That is not a Feeder Class');
  }
  if (content.spacing !== undefined && !(content.spacing > 0 && content.spacing <= MAX_SPACING_IN)) {
    throw new Error(`Spacing is a number above 0, up to ${MAX_SPACING_IN} inches`);
  }
  if (content.minTempF !== undefined && !(content.minTempF >= MIN_TEMP_F && content.minTempF <= MAX_TEMP_F)) {
    throw new Error(`The lowest temperature is a number from ${MIN_TEMP_F} to ${MAX_TEMP_F} °F`);
  }
  for (const [kind, recurrence] of Object.entries(content.tasks ?? {})) {
    if (!TASK_KINDS.some(k => k === kind)) throw new Error(`${kind} is not a kind of Task`);
    if (!Number.isInteger(recurrence.everyDays) || recurrence.everyDays < 1 || recurrence.everyDays > MAX_EVERY_DAYS) {
      throw new Error(`Days between Tasks is a whole number from 1 to ${MAX_EVERY_DAYS}`);
    }
  }
}

/** Trims the text fields, so no guide holds an empty one. */
const clean = (content: GuideContent): GuideContent => ({ ...content, name: content.name.trim() });

const liveGuide = (guides: CustomPlantGuide[], id: string) => {
  const guide = guides.find(g => g.id === id && !g.deletedAt);
  if (!guide) throw new Error('That guide does not exist');
  return guide;
};

export function planCreateCustomGuide(
  content: GuideContent,
  copiedFrom: CustomPlantGuide['copiedFrom'],
  ctx: PlanContext,
): Change[] {
  checkGuideContent(content);
  const guide: CustomPlantGuide = {
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    content: clean(content),
    ...(copiedFrom && { copiedFrom }),
  };
  return [{ store: 'customPlantGuide', put: guide }];
}

export function planUpdateCustomGuide(
  guides: CustomPlantGuide[],
  id: string,
  content: GuideContent,
  ctx: PlanContext,
): Change[] {
  checkGuideContent(content);
  return [{ store: 'customPlantGuide', put: { ...liveGuide(guides, id), content: clean(content), updatedAt: ctx.now } }];
}

export function planArchiveCustomGuide(
  guides: CustomPlantGuide[],
  id: string,
  archived: boolean,
  ctx: PlanContext,
): Change[] {
  const { archived: _was, ...guide } = liveGuide(guides, id);
  return [{ store: 'customPlantGuide', put: { ...guide, ...(archived && { archived: true }), updatedAt: ctx.now } }];
}

/** A guide any Plant still uses, even a removed one, is archived, never deleted. */
export function planDeleteCustomGuide(
  guides: CustomPlantGuide[],
  plants: Plant[],
  id: string,
  ctx: PlanContext,
): Change[] {
  const guide = liveGuide(guides, id);
  if (plants.some(p => !p.deletedAt && p.guideId === id)) {
    throw new Error('A Plant still uses this guide, so it can only be archived');
  }
  return [{ store: 'customPlantGuide', put: { ...guide, deletedAt: ctx.now, updatedAt: ctx.now } }];
}
