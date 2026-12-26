// Scheduling commands as pure planners (issue #44): records in, changes out, `today` an argument.
import {
  NON_TASK_LOG_KINDS,
  type Area,
  type Change,
  type LogEntry,
  type LogKind,
  type Recurrence,
  type Stage,
  type Task,
  type TaskKind,
} from '../db/records';
import { shelteredFor } from '../areas/areas';
import type { PlanContext } from '../db/planners';
import type { Unit } from '../supplies/units';
import { addDays, daysBetween } from './dates';
import { effectiveRecurrence, intervalFor, nextDueDate, place } from './due';

/** What the scheduler needs to know about a Plant. `recurrence` is the effective one: the guide's default with the Plant's overrides. */
export interface SchedulingPlant {
  id: string;
  areaId: string;
  stage: Stage;
  recurrence: Partial<Record<TaskKind, Recurrence>>;
  /** Where its container says rain does not reach it, over the Area's say (issue #203). */
  container?: { sheltered?: boolean };
}

const kindsOf = (plant: SchedulingPlant) =>
  Object.entries(plant.recurrence) as [TaskKind, Recurrence][];

const newTask = (
  plantId: string,
  kind: TaskKind,
  dueDate: string,
  recurrence: Recurrence | null,
  ctx: PlanContext,
): Task => ({
  id: ctx.newId(),
  createdAt: ctx.now,
  updatedAt: ctx.now,
  plantId,
  kind,
  dueDate,
  status: 'open',
  recurrence,
});

export interface AddPlant {
  plant: SchedulingPlant;
  /** When care was last done, per kind, if the owner knows. */
  lastDone?: Partial<Record<TaskKind, string>>;
}

/** One open Task per recurrence kind for a newly added Plant. */
export function planAddPlantTasks({ plant, lastDone = {} }: AddPlant, today: string, ctx: PlanContext): Change[] {
  const changes: Change[] = [];
  for (const [kind, recurrence] of kindsOf(plant)) {
    const done = lastDone[kind];
    const due = done
      ? nextDueDate(kind, recurrence, plant.stage, done, today)
      : nextWithoutHistory(kind, recurrence, plant.stage, today);
    if (due === null) continue;
    changes.push({ store: 'task', put: newTask(plant.id, kind, due, recurrence, ctx) });
  }
  return changes;
}

/** Kinds due today on a new Plant with no history; every other kind is due one interval out (issue #44). */
const DUE_ON_ADD: ReadonlySet<TaskKind> = new Set(['water']);

/** Other kinds outside their seasonal window wait for it; water has no window (see `effectiveRecurrence`). */
function nextWithoutHistory(kind: TaskKind, recurrence: Recurrence, stage: Stage, today: string) {
  const { window, ...rest } = effectiveRecurrence(kind, recurrence, stage);
  const interval = intervalFor(rest, stage);
  if (interval === null) return null;
  const anchor = DUE_ON_ADD.has(kind) ? today : addDays(today, interval);
  return place(anchor, window, today);
}

/** The records a care plan reads. Deleted ones are ignored. */
export interface CareState {
  tasks: Task[];
  logEntries: LogEntry[];
}

export interface Care {
  plant: SchedulingPlant;
  kind: LogKind;
  /** The calendar date the care happened: today, or earlier. */
  date: string;
  source?: 'rain';
  note?: string;
  /** Harvest only. */
  part?: string;
  amount?: number;
  unit?: Unit;
}

const isTaskKind = (kind: LogKind): kind is TaskKind =>
  !(NON_TASK_LOG_KINDS as readonly string[]).includes(kind);

/** The Task that follows one just closed, from care done on `from`; none when the kind or Stage has no interval. */
function followUp(plant: SchedulingPlant, kind: TaskKind, from: string, today: string, ctx: PlanContext): Change[] {
  const recurrence = plant.recurrence[kind];
  const due = recurrence ? nextDueDate(kind, recurrence, plant.stage, from, today) : null;
  return recurrence && due !== null ? [{ store: 'task', put: newTask(plant.id, kind, due, recurrence, ctx) }] : [];
}

const openTask = (tasks: Task[], plantId: string, kind: TaskKind) =>
  tasks.find(t => !t.deletedAt && t.status === 'open' && t.plantId === plantId && t.kind === kind);

/**
 * Care happened, from a Task or anywhere else. Writes the Log Entry, closes the Plant's open Task
 * of that kind as done and makes the next one from the date. Only the latest dated entry of a kind
 * drives the schedule, so an older backdated entry is written and nothing else changes.
 */
export function planLogCare(care: Care, state: CareState, today: string, ctx: PlanContext): Change[] {
  const { plant, kind, date } = care;
  if (date > today) throw new Error('Care cannot be logged for a date in the future');
  if (care.amount !== undefined && !(Number.isFinite(care.amount) && care.amount > 0)) {
    throw new Error('An amount is a number above 0');
  }

  const entry: LogEntry = {
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    date,
    kind,
    plantId: plant.id,
    ...(care.source && { source: care.source }),
    ...(care.note && { note: care.note }),
    ...(kind === 'harvest' && care.part && { part: care.part }),
    ...(kind === 'harvest' && care.amount !== undefined && { amount: care.amount, ...(care.unit && { unit: care.unit }) }),
  };
  if (!isTaskKind(kind)) return [{ store: 'logEntry', put: entry }];

  // An entry on the same day already drove the schedule, so only a strictly later date takes over.
  const hasEntryFromSameDayOrLater = state.logEntries.some(
    e => !e.deletedAt && e.plantId === plant.id && e.kind === kind && e.date >= date,
  );
  if (hasEntryFromSameDayOrLater) return [{ store: 'logEntry', put: entry }];

  const open = openTask(state.tasks, plant.id, kind);
  if (!open) return [{ store: 'logEntry', put: entry }, ...followUp(plant, kind, date, today, ctx)];

  const closed: Task = { ...open, status: 'done', logEntryId: entry.id, updatedAt: ctx.now };
  const oneOff = open.recurrence === null;
  return [
    { store: 'logEntry', put: { ...entry, taskId: open.id } },
    { store: 'task', put: closed },
    ...(oneOff ? [] : followUp(plant, kind, date, today, ctx)),
  ];
}

function requireOpen(task: Task) {
  if (task.status !== 'open' || task.deletedAt) throw new Error('That Task is not open');
}

/** Skip: not needed this time. No Log Entry; the next Task is one interval after today. */
export function planSkip(task: Task, plant: SchedulingPlant, today: string, ctx: PlanContext): Change[] {
  requireOpen(task);
  if (task.plantId !== plant.id) throw new Error('That Task belongs to another Plant');
  const skipped: Change = { store: 'task', put: { ...task, status: 'skipped', updatedAt: ctx.now } };
  return task.recurrence ? [skipped, ...followUp(plant, task.kind, today, today, ctx)] : [skipped];
}

/** Snooze: the same Task, hidden from Today until a later day. It stays overdue from its due date. */
export function planSnooze(task: Task, until: string, today: string, ctx: PlanContext): Change[] {
  requireOpen(task);
  if (until <= today) throw new Error('Snooze hides a Task until a later day');
  return [{ store: 'task', put: { ...task, snoozedUntil: until, updatedAt: ctx.now } }];
}

/** The quick choices: tomorrow, 3 days and 1 week. */
export const snoozeOptions = (today: string) => [1, 3, 7].map(days => addDays(today, days));

/** Due or overdue, and not snoozed past today. */
export function isOnToday(task: Task, today: string): boolean {
  if (task.status !== 'open' || task.deletedAt) return false;
  if (task.snoozedUntil && task.snoozedUntil > today) return false;
  return task.dueDate <= today;
}

/** Days past the original due date, whether or not the Task is snoozed. */
export const overdueDays = (task: Task, today: string) => Math.max(0, daysBetween(task.dueDate, today));

export interface Replan {
  plant: SchedulingPlant;
  tasks: Task[];
  /** The latest date care was done, per kind. */
  lastDone?: Partial<Record<TaskKind, string>>;
  /** The date the Plant was added, for a kind never done. */
  addedOn: string;
}

const sameRecurrence = (a: Recurrence | null, b: Recurrence) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A Stage change or an override edit: each open Task is dated again from last done (or the add
 * date) plus the new interval, floored at today, keeping any snooze. A Stage with no interval
 * cancels the Task; a kind that comes back gets a fresh one. One-off Tasks are left alone.
 */
export function planReplan({ plant, tasks, lastDone = {}, addedOn }: Replan, today: string, ctx: PlanContext): Change[] {
  const ofPlant = tasks.filter(t => t.plantId === plant.id && t.status === 'open' && !t.deletedAt);
  const kinds = new Set([...kindsOf(plant).map(([kind]) => kind), ...ofPlant.map(t => t.kind)]);
  const changes: Change[] = [];

  for (const kind of kinds) {
    const open = ofPlant.find(t => t.kind === kind);
    if (open?.recurrence === null) continue;
    const recurrence = plant.recurrence[kind];
    const due = recurrence ? nextDueDate(kind, recurrence, plant.stage, lastDone[kind] ?? addedOn, today) : null;

    if (!recurrence || due === null) {
      if (open) changes.push({ store: 'task', put: { ...open, status: 'cancelled', updatedAt: ctx.now } });
    } else if (!open) {
      changes.push({ store: 'task', put: newTask(plant.id, kind, due, recurrence, ctx) });
    } else if (open.dueDate !== due || !sameRecurrence(open.recurrence, recurrence)) {
      changes.push({ store: 'task', put: { ...open, dueDate: due, recurrence, updatedAt: ctx.now } });
    }
  }
  return changes;
}

export interface AreaTasks {
  /** The Plants ticked on the sheet. */
  plants: SchedulingPlant[];
  kind: TaskKind;
  dueDate: string;
  /** Null for a one-off. */
  recurrence: Recurrence | null;
}

/**
 * Creating a Task from an Area makes an ordinary Task per Plant, with no link back to the Area.
 * A Plant that already has an open Task of that kind keeps it and is named in `alreadyOpen`.
 */
export function planAreaTasks(
  { plants, kind, dueDate, recurrence }: AreaTasks,
  tasks: Task[],
  ctx: PlanContext,
): { changes: Change[]; alreadyOpen: string[] } {
  const changes: Change[] = [];
  const alreadyOpen: string[] = [];
  for (const plant of distinct(plants)) {
    if (openTask(tasks, plant.id, kind)) alreadyOpen.push(plant.id);
    else changes.push({ store: 'task', put: newTask(plant.id, kind, dueDate, recurrence, ctx) });
  }
  return { changes, alreadyOpen };
}

export type AreaCare = Omit<Care, 'plant'> & { plants: SchedulingPlant[] };

const distinct = (plants: SchedulingPlant[]) => [...new Map(plants.map(p => [p.id, p])).values()];

/** Care for a whole Area is one Log Entry per Plant; there is no Area-level entry. */
export function planAreaLog({ plants, ...care }: AreaCare, state: CareState, today: string, ctx: PlanContext): Change[] {
  return distinct(plants).flatMap(plant => planLogCare({ plant, ...care }, state, today, ctx));
}

export interface Rain {
  plants: SchedulingPlant[];
  areas: Area[];
  tasks: Task[];
  logEntries: LogEntry[];
}

/**
 * Rain waters every Plant in an unsheltered Area that has an open water Task, due or not. The entries
 * are dated the day it fell (`date`, today unless it fell yesterday), with no amount.
 */
export function planCountRain(
  { plants, areas, tasks, logEntries }: Rain,
  today: string,
  ctx: PlanContext,
  date: string = today,
): Change[] {
  const rained = plants.filter(plant => {
    const area = areas.find(a => a.id === plant.areaId && !a.deletedAt);
    return area && !shelteredFor(plant, area) && openTask(tasks, plant.id, 'water');
  });
  return planAreaLog({ plants: rained, kind: 'water', date, source: 'rain' }, { tasks, logEntries }, today, ctx);
}
