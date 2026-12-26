// When a Task falls due (issue #44). Pure: `today` is always an argument.
import type { Recurrence, Stage, TaskKind } from '../db/records';
import { addDays } from './dates';

type SeasonWindow = { from: number; to: number };
type Windows = Recurrence['window'];

/** One window or several (issue #213), as a list. */
const windowsOf = (window: Windows): SeasonWindow[] => (window === undefined ? [] : Array.isArray(window) ? window : [window]);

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
 * Stage and never held to a season: it waters at the Stage's interval, or the base one. Dormancy
 * only changes how often.
 */
export function effectiveRecurrence(kind: TaskKind, recurrence: Recurrence, stage: Stage): Recurrence {
  if (kind !== 'water') return recurrence;
  return { everyDays: recurrence.byStage?.[stage] ?? recurrence.everyDays };
}

/** Days between Tasks at this Stage, or null when the guide pauses this kind in the Stage. */
export function intervalFor(recurrence: Recurrence, stage: Stage): number | null {
  if (recurrence.pausedStages?.includes(stage)) return null;
  return recurrence.byStage?.[stage] ?? recurrence.everyDays;
}

/**
 * Puts a candidate date where a Task may sit: never before today, and inside a seasonal window, or at
 * the start of the nearest one. With two windows (spring and fall) a date between them waits for the
 * fall one, and a date after the fall one waits for next spring.
 */
export function place(candidate: string, window: Windows, today: string): string {
  const date = candidate < today ? today : candidate;
  const windows = windowsOf(window);
  if (windows.length === 0 || windows.some(w => inWindow(date, w))) return date;
  return windows.map(w => nextWindowStart(date, w)).reduce((first, next) => (next < first ? next : first));
}

/**
 * The due date of the Task that follows care done on `from`, or null when the guide pauses
 * this kind in the Plant's Stage.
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
