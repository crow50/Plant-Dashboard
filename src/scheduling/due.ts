// When a Task falls due (issue #44). Pure: `today` is always an argument.
import type { Recurrence, Stage, TaskKind } from '../db/records';
import { addDays } from './dates';

type SeasonWindow = NonNullable<Recurrence['window']>;

const monthOf = (date: string) => Number(date.slice(5, 7));

const inWindow = (date: string, { from, to }: SeasonWindow) => {
  const month = monthOf(date);
  return from <= to ? month >= from && month <= to : month >= from || month <= to;
};

/** The first day of the window's start month, on or after `date`. */
function nextWindowStart(date: string, { from }: SeasonWindow): string {
  const year = Number(date.slice(0, 4));
  const startIn = (y: number) => `${y}-${String(from).padStart(2, '0')}-01`;
  return startIn(year) >= date ? startIn(year) : startIn(year + 1);
}

/**
 * What applies to a kind of Task. A Plant always needs some water, so water is never paused for a
 * Stage and never held to a season: a Stage with no entry waters at the base interval, and the
 * window is ignored. Dormancy only changes how often.
 */
export function effectiveRecurrence(kind: TaskKind, recurrence: Recurrence, stage: Stage): Recurrence {
  if (kind !== 'water') return recurrence;
  return { everyDays: recurrence.byStage?.[stage] ?? recurrence.everyDays };
}

/** Days between Tasks at this Stage, or null when the Stage has no Task of this kind. */
export function intervalFor(recurrence: Recurrence, stage: Stage): number | null {
  if (!recurrence.byStage) return recurrence.everyDays;
  return recurrence.byStage[stage] ?? null;
}

/**
 * Puts a candidate date where a Task may sit: never before today, and inside the seasonal window,
 * or at the start of the next one.
 */
export function place(candidate: string, window: SeasonWindow | undefined, today: string): string {
  const date = candidate < today ? today : candidate;
  if (!window || inWindow(date, window)) return date;
  return nextWindowStart(date, window);
}

/**
 * The due date of the Task that follows care done on `from`, or null when the Plant's Stage has
 * no Task of this kind.
 */
export function nextDueDate(
  kind: TaskKind,
  recurrence: Recurrence,
  stage: Stage,
  from: string,
  today: string,
): string | null {
  const { window, ...rest } = effectiveRecurrence(kind, recurrence, stage);
  const interval = intervalFor(rest, stage);
  if (interval === null) return null;
  return place(addDays(from, interval), window, today);
}
