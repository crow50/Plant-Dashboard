// Plant commands as pure planners (issue #72): records in, changes out, `today` an argument.
import { LAYERS, STAGES } from '../guides/constants';
import {
  planAddPlantTasks,
  planAreaLog,
  planCountRain,
  planLogCare,
  planReplan,
  planSkip,
  planSnooze,
  type Care,
  type SchedulingPlant,
} from '../scheduling/plan';
import { drawsDown, giveBack, withDraw, type DrawInput } from './draw';
import type { PlanContext } from './planners';
import {
  CONTAINER_MATERIALS,
  CONTAINER_UNITS,
  REMOVAL_REASONS,
  type Area,
  type Change,
  type Layer,
  type LogEntry,
  type Plant,
  type PlantContainer,
  type RemovalReason,
  type Recurrence,
  type Stage,
  type Supply,
  type Task,
  type TaskKind,
} from './records';

/** The Tasks a guide gives a new Plant, by kind. */
export type GuideTasks = Partial<Record<TaskKind, Recurrence>>;

export interface NewPlant {
  guideId: string;
  areaId: string;
  name: string;
  stage: Stage;
  layer?: Layer;
  /** Set when it is grown in a container; left out, it is in the ground (issue #203). */
  container?: PlantContainer;
}

const alive = <R extends { deletedAt?: string }>(records: R[]) => records.filter(r => !r.deletedAt);

function livePlant(plants: Plant[], id: string): Plant {
  const plant = plants.find(p => p.id === id && !p.deletedAt);
  if (!plant) throw new Error('That Plant does not exist');
  return plant;
}

/** What is kept of a container: trimmed, with nothing empty in it. In a container with no details is `{}`. */
function cleanContainer(container: PlantContainer): PlantContainer {
  const { size, material, ph, sheltered } = container;
  if (size !== undefined) {
    if (!(Number.isInteger(size.amount) && size.amount >= 1 && size.amount <= MAX_CONTAINER_SIZE)) {
      throw new Error(`A container size is a whole number from 1 to ${MAX_CONTAINER_SIZE}`);
    }
    if (!CONTAINER_UNITS.includes(size.unit)) throw new Error('That is not a unit for a container');
  }
  if (material !== undefined && !CONTAINER_MATERIALS.includes(material)) throw new Error('That is not a container material');
  if (ph !== undefined && !(Number.isFinite(ph) && ph >= 0 && ph <= 14)) throw new Error('pH is a number from 0 to 14');
  const note = container.note?.trim();
  const texture = container.texture?.trim();
  return {
    ...(size && { size: { amount: size.amount, unit: size.unit } }),
    ...(material && { material }),
    ...(note && { note }),
    ...(sheltered !== undefined && { sheltered }),
    ...(ph !== undefined && { ph }),
    ...(texture && { texture }),
  };
}

/** The biggest container size: 1000 of any unit is far past any pot. */
const MAX_CONTAINER_SIZE = 1000;

function checkFields(areas: Area[], { areaId, name, stage, layer }: Omit<NewPlant, 'guideId' | 'container'>) {
  if (!name.trim()) throw new Error('A Plant needs a name');
  if (!alive(areas).some(a => a.id === areaId)) throw new Error('That Area does not exist');
  if (!STAGES.includes(stage)) throw new Error('That is not a Stage');
  if (layer !== undefined && !LAYERS.includes(layer)) throw new Error('That is not a Layer');
}

const scheduling = (plant: Plant, recurrence: GuideTasks): SchedulingPlant => ({
  id: plant.id,
  areaId: plant.areaId,
  stage: plant.stage,
  recurrence,
  ...(plant.container && { container: plant.container }),
});

/** The Plant, and the Tasks its guide starts it with: water today, the rest one interval out. */
export function planAddPlant(
  areas: Area[],
  input: NewPlant,
  guideTasks: GuideTasks,
  today: string,
  ctx: PlanContext,
): Change[] {
  checkFields(areas, input);
  if (!input.guideId) throw new Error('A Plant needs a Plant Guide');
  const plant: Plant = {
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    guideId: input.guideId,
    areaId: input.areaId,
    name: input.name.trim(),
    stage: input.stage,
    ...(input.layer && { layer: input.layer }),
    ...(input.container && { container: cleanContainer(input.container) }),
    addedOn: today,
  };
  return [
    { store: 'plant', put: plant },
    ...planAddPlantTasks({ plant: scheduling(plant, guideTasks) }, today, ctx),
  ];
}

export interface PlantDetails {
  name: string;
  areaId: string;
  /** Undefined takes the guide's Layer. */
  layer?: Layer;
  /** Undefined means in the ground: an earlier container is taken off. */
  container?: PlantContainer;
}

/** Name, Area, Layer and container. A Stage change is `planSetStage`, which also dates the Tasks again. */
export function planUpdatePlant(
  plants: Plant[],
  areas: Area[],
  id: string,
  details: PlantDetails,
  ctx: PlanContext,
): Change[] {
  const { layer: _old, container: _container, ...plant } = livePlant(plants, id);
  checkFields(areas, { ...details, stage: plant.stage });
  return [
    {
      store: 'plant',
      put: {
        ...plant,
        name: details.name.trim(),
        areaId: details.areaId,
        ...(details.layer && { layer: details.layer }),
        ...(details.container && { container: cleanContainer(details.container) }),
        updatedAt: ctx.now,
      },
    },
  ];
}

/** The latest date care was done, per kind, from the Plant's Log Entries. */
export function lastDoneOf(plantId: string, logEntries: LogEntry[]): Partial<Record<TaskKind, string>> {
  const latest: Partial<Record<TaskKind, string>> = {};
  for (const entry of alive(logEntries)) {
    if (entry.plantId !== plantId) continue;
    const kind = entry.kind as TaskKind;
    if (!(kind in { water: 1, feed: 1, amend: 1, harvest: 1, inspect: 1 })) continue;
    if (!latest[kind] || entry.date > latest[kind]!) latest[kind] = entry.date;
  }
  return latest;
}

/** A new Stage: the Plant changes, and each open Task is dated again for it. */
export function planSetStage(
  plants: Plant[],
  tasks: Task[],
  logEntries: LogEntry[],
  id: string,
  stage: Stage,
  guideTasks: GuideTasks,
  today: string,
  ctx: PlanContext,
): Change[] {
  const plant = livePlant(plants, id);
  if (!STAGES.includes(stage)) throw new Error('That is not a Stage');
  if (plant.removedOn) throw new Error('A removed Plant has no Stage to change');
  if (plant.stage === stage) return [];
  const next: Plant = { ...plant, stage, updatedAt: ctx.now };
  return [
    { store: 'plant', put: next },
    ...planReplan(
      { plant: scheduling(next, guideTasks), tasks, lastDone: lastDoneOf(id, logEntries), addedOn: plant.addedOn },
      today,
      ctx,
    ),
  ];
}

export interface Removal {
  date: string;
  reason: RemovalReason;
}

/** Leaving the Garden: the Plant and its history stay, its open Tasks are cancelled. */
export function planRemovePlant(
  plants: Plant[],
  tasks: Task[],
  id: string,
  { date, reason }: Removal,
  today: string,
  ctx: PlanContext,
): Change[] {
  const plant = livePlant(plants, id);
  if (plant.removedOn) throw new Error('That Plant is already removed');
  if (!REMOVAL_REASONS.includes(reason)) throw new Error('That is not a reason');
  if (date > today) throw new Error('A Plant cannot be removed on a date in the future');
  return [
    { store: 'plant', put: { ...plant, removedOn: date, removalReason: reason, updatedAt: ctx.now } },
    ...cancelOpen(tasks, id, ctx),
  ];
}

/** Puts a removed Plant back. Its Tasks start again from today. */
export function planRestorePlant(
  plants: Plant[],
  tasks: Task[],
  logEntries: LogEntry[],
  id: string,
  guideTasks: GuideTasks,
  today: string,
  ctx: PlanContext,
): Change[] {
  const { removedOn, removalReason, ...plant } = livePlant(plants, id);
  if (!removedOn) throw new Error('That Plant is not removed');
  const next: Plant = { ...plant, updatedAt: ctx.now };
  return [
    { store: 'plant', put: next },
    ...planReplan(
      { plant: scheduling(next, guideTasks), tasks, lastDone: lastDoneOf(id, logEntries), addedOn: today },
      today,
      ctx,
    ),
  ];
}

const cancelOpen = (tasks: Task[], plantId: string, ctx: PlanContext): Change[] =>
  alive(tasks)
    .filter(t => t.plantId === plantId && t.status === 'open')
    .map(t => ({ store: 'task', put: { ...t, status: 'cancelled', updatedAt: ctx.now } }));

/** For a mistake: the Plant, its Tasks and its Log Entries all go (as tombstones, so a sync carries it). */
export function planDeletePlant(
  plants: Plant[],
  tasks: Task[],
  logEntries: LogEntry[],
  supplies: Supply[],
  id: string,
  ctx: PlanContext,
): Change[] {
  const plant = livePlant(plants, id);
  const gone = <R extends { deletedAt?: string; updatedAt: string }>(record: R): R => ({
    ...record,
    deletedAt: ctx.now,
    updatedAt: ctx.now,
  });
  return [
    { store: 'plant', put: gone(plant) },
    ...alive(tasks)
      .filter(t => t.plantId === id)
      .map((t): Change => ({ store: 'task', put: gone(t) })),
    ...alive(logEntries)
      .filter(e => e.plantId === id)
      .map((e): Change => ({ store: 'logEntry', put: gone(e) })),
    // What its feeding drew comes back to the Shed. Removal never gives stock back; only Delete does.
    ...giveBack(supplies, alive(logEntries).filter(e => e.plantId === id), ctx),
  ];
}

/** Care for one Plant: the entry, and the Tasks it closes and starts (issue #74). */
export function planCareForPlant(
  plants: Plant[],
  tasks: Task[],
  logEntries: LogEntry[],
  plantId: string,
  care: CareInput,
  guideTasks: GuideTasks,
  today: string,
  ctx: PlanContext,
  draw?: Drawing,
): Change[] {
  const plant = livePlant(plants, plantId);
  if (plant.removedOn) throw new Error('That Plant has been removed');
  const changes = planLogCare(
    { ...care, plant: scheduling(plant, guideTasks) },
    { tasks, logEntries },
    today,
    ctx,
  );
  return drawn(changes, care, draw, ctx);
}

/** The Shed to draw from, and what to draw (issue #77). Only feed and amend entries draw. */
export type Drawing = DrawInput & { supplies: Supply[] };

function drawn(changes: Change[], care: CareInput, draw: Drawing | undefined, ctx: PlanContext): Change[] {
  if (!draw) return changes;
  if (!drawsDown(care.kind)) throw new Error('Only feed and amend entries draw from the Shed');
  return withDraw(changes, draw.supplies, draw, ctx);
}

export type CareInput = Omit<Care, 'plant'>;

/** The same care for every Plant still growing in an Area: one entry each, no Area-level entry. */
export function planCareForArea(
  plants: Plant[],
  tasks: Task[],
  logEntries: LogEntry[],
  areaId: string,
  care: CareInput,
  guideTasksOf: (guideId: string) => GuideTasks,
  today: string,
  ctx: PlanContext,
  draw?: Drawing,
): Change[] {
  const here = alive(plants).filter(p => p.areaId === areaId && !p.removedOn);
  if (here.length === 0) throw new Error('There are no Plants in that Area');
  const changes = planAreaLog(
    { ...care, plants: here.map(p => scheduling(p, guideTasksOf(p.guideId))) },
    { tasks, logEntries },
    today,
    ctx,
  );
  return drawn(changes, care, draw, ctx);
}

/**
 * Takes a Log Entry back: the entry goes, the Task it closed opens again and the Task it started
 * goes. Refused when that follow-up Task has itself been dealt with, since undoing would lose it.
 */
export function planUndoLog(tasks: Task[], logEntries: LogEntry[], entryId: string, ctx: PlanContext): Change[] {
  const entry = alive(logEntries).find(e => e.id === entryId);
  if (!entry) throw new Error('That entry does not exist');
  const changes: Change[] = [{ store: 'logEntry', put: { ...entry, deletedAt: ctx.now, updatedAt: ctx.now } }];
  const closed = alive(tasks).find(t => t.logEntryId === entryId);
  if (closed) {
    const { logEntryId: _link, ...reopened } = closed;
    changes.push({ store: 'task', put: { ...reopened, status: 'open', updatedAt: ctx.now } });
  }
  // What the entry started: made at the same instant, for the same Plant and kind.
  const started = alive(tasks).filter(
    t =>
      t.plantId === entry.plantId &&
      t.kind === entry.kind &&
      t.id !== closed?.id &&
      t.createdAt === entry.createdAt,
  );
  for (const task of started) {
    if (task.status !== 'open') throw new Error('Later care depends on this entry, so it cannot be undone');
    changes.push({ store: 'task', put: { ...task, deletedAt: ctx.now, updatedAt: ctx.now } });
  }
  return changes;
}

/** The same care for chosen Plants (those with a Task ticked on Today): one entry each. */
export function planCareForPlants(
  plants: Plant[],
  tasks: Task[],
  logEntries: LogEntry[],
  plantIds: string[],
  care: CareInput,
  guideTasksOf: (guideId: string) => GuideTasks,
  today: string,
  ctx: PlanContext,
  draw?: Drawing,
): Change[] {
  const chosen = alive(plants).filter(p => plantIds.includes(p.id) && !p.removedOn);
  const changes = planAreaLog(
    { ...care, plants: chosen.map(p => scheduling(p, guideTasksOf(p.guideId))) },
    { tasks, logEntries },
    today,
    ctx,
  );
  return drawn(changes, care, draw, ctx);
}

const openTasks = (tasks: Task[], ids: string[]) => {
  const found = alive(tasks).filter(t => ids.includes(t.id) && t.status === 'open');
  if (found.length === 0) throw new Error('Those Tasks are no longer open');
  return found;
};

/** Skip: not needed this time. Each closes with no Log Entry and the next comes one interval from today. */
export function planSkipTasks(
  plants: Plant[],
  tasks: Task[],
  taskIds: string[],
  guideTasksOf: (guideId: string) => GuideTasks,
  today: string,
  ctx: PlanContext,
): Change[] {
  return openTasks(tasks, taskIds).flatMap(task => {
    const plant = livePlant(plants, task.plantId);
    return planSkip(task, scheduling(plant, guideTasksOf(plant.guideId)), today, ctx);
  });
}

/** Snooze: hidden from Today until `until`, still overdue from the due date. */
export function planSnoozeTasks(tasks: Task[], taskIds: string[], until: string, today: string, ctx: PlanContext): Change[] {
  return openTasks(tasks, taskIds).flatMap(task => planSnooze(task, until, today, ctx));
}

/** Undo for a skip: the Task opens again and the one made for after it goes. */
export function planUndoSkip(tasks: Task[], taskIds: string[], ctx: PlanContext): Change[] {
  return alive(tasks)
    .filter(t => taskIds.includes(t.id) && t.status === 'skipped')
    .flatMap((skipped): Change[] => {
      const next = alive(tasks).filter(
        t =>
          t.plantId === skipped.plantId &&
          t.kind === skipped.kind &&
          t.id !== skipped.id &&
          t.createdAt === skipped.updatedAt,
      );
      if (next.some(t => t.status !== 'open')) throw new Error('Later care depends on this, so it cannot be undone');
      return [
        { store: 'task', put: { ...skipped, status: 'open', updatedAt: ctx.now } },
        ...next.map((t): Change => ({ store: 'task', put: { ...t, deletedAt: ctx.now, updatedAt: ctx.now } })),
      ];
    });
}

/** Undo for a snooze: back to the date each Task was hidden until before, or not hidden. */
export function planUnsnooze(
  tasks: Task[],
  previous: Record<string, string | undefined>,
  ctx: PlanContext,
): Change[] {
  return alive(tasks)
    .filter(t => t.id in previous)
    .map((t): Change => {
      const { snoozedUntil: _snoozed, ...rest } = t;
      const before = previous[t.id];
      return { store: 'task', put: { ...rest, ...(before && { snoozedUntil: before }), updatedAt: ctx.now } };
    });
}

/** Undo for several entries at once: each entry's Tasks are put back and the Shed gets back what they drew. */
export function planUndoLogs(
  tasks: Task[],
  logEntries: LogEntry[],
  supplies: Supply[],
  entryIds: string[],
  ctx: PlanContext,
): Change[] {
  const entries = alive(logEntries).filter(e => entryIds.includes(e.id));
  return [
    ...entryIds.flatMap(id => planUndoLog(tasks, logEntries, id, ctx)),
    ...giveBack(supplies, entries, ctx),
  ];
}

/** "Count rain as watering" for the day it fell: every Plant still growing in an unsheltered Area with an open water Task. */
export function planCountRainFor(
  plants: Plant[],
  areas: Area[],
  tasks: Task[],
  logEntries: LogEntry[],
  date: string,
  guideTasksOf: (guideId: string) => GuideTasks,
  today: string,
  ctx: PlanContext,
): Change[] {
  if (date > today) throw new Error('Rain cannot be counted for a day that has not come');
  const growing = alive(plants).filter(p => !p.removedOn);
  return planCountRain(
    {
      plants: growing.map(p => scheduling(p, guideTasksOf(p.guideId))),
      areas: alive(areas),
      tasks,
      logEntries,
    },
    today,
    ctx,
    date,
  );
}
