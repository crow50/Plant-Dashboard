import { describe, expect, it } from 'vitest';
import {
  lastDoneOf,
  planAddPlant,
  planCareForArea,
  planCareForPlant,
  planCareForPlants,
  planCountRainFor,
  planSkipTasks,
  planSnoozeTasks,
  planUndoSkip,
  planUnsnooze,
  planUndoLog,
  planDeletePlant,
  planRemovePlant,
  planRestorePlant,
  planSetStage,
  planUpdatePlant,
} from './plantPlanners';
import type { Area, Change, LogEntry, Plant, Task } from './records';

const today = '2026-03-10';
let n = 0;
const ctx = () => ({ now: '2026-03-10T09:00:00.000Z', newId: () => `id-${++n}` });
const stamp = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const area = (over: Partial<Area> = {}): Area => ({
  id: 'a1', ...stamp, name: 'Bed', kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...over,
});
const plant = (over: Partial<Plant> = {}): Plant => ({
  id: 'p1', ...stamp, guideId: 'blueberry', areaId: 'a1', name: 'Blueberry', stage: 'vegetative', addedOn: '2026-03-01', ...over,
});
const task = (over: Partial<Task> = {}): Task => ({
  id: 't1', ...stamp, plantId: 'p1', kind: 'water', dueDate: '2026-03-12', status: 'open', recurrence: { everyDays: 3 }, ...over,
});
const guideTasks = { water: { everyDays: 3 }, feed: { everyDays: 14 } };
const puts = (changes: Change[], store: string) =>
  changes.flatMap(c => (c.store === store && 'put' in c ? [c.put] : [])) as never[] as Record<string, unknown>[];

describe('planAddPlant', () => {
  it('makes the Plant and one Task per guide kind, water due today', () => {
    const changes = planAddPlant([area()], { guideId: 'blueberry', areaId: 'a1', name: ' Bluey ', stage: 'vegetative' }, guideTasks, today, ctx());
    expect(puts(changes, 'plant')[0]).toMatchObject({ name: 'Bluey', areaId: 'a1', addedOn: today, guideId: 'blueberry' });
    const tasks = puts(changes, 'task');
    expect(tasks).toHaveLength(2);
    expect(tasks.find(t => t.kind === 'water')).toMatchObject({ dueDate: today, status: 'open' });
    expect(tasks.find(t => t.kind === 'feed')).toMatchObject({ dueDate: '2026-03-24' });
  });

  it('rejects a missing Area, a deleted Area and an empty name', () => {
    const input = { guideId: 'g', areaId: 'a1', name: 'x', stage: 'vegetative' as const };
    expect(() => planAddPlant([], input, guideTasks, today, ctx())).toThrow('Area');
    expect(() => planAddPlant([area({ deletedAt: 'x' })], input, guideTasks, today, ctx())).toThrow('Area');
    expect(() => planAddPlant([area()], { ...input, name: '  ' }, guideTasks, today, ctx())).toThrow('name');
  });
});

describe('a Plant in a container (issue #206)', () => {
  const input = { guideId: 'g', areaId: 'a1', name: 'x', stage: 'vegetative' as const };
  const put = (container: Plant['container']) =>
    (planAddPlant([area()], { ...input, container }, guideTasks, today, ctx())[0] as { put: Plant }).put;

  it('keeps a whole-number size, a material and a note, and drops what is empty', () => {
    expect(put({ size: { amount: 5, unit: 'gallon' }, material: 'fabric', note: ' 1.5 gallon ', texture: ' ' })).toMatchObject({
      container: { size: { amount: 5, unit: 'gallon' }, material: 'fabric', note: '1.5 gallon' },
    });
    expect(put({}).container).toEqual({});
    expect(put(undefined)).not.toHaveProperty('container');
  });

  it.each([1.5, 0, -2, 1001, NaN])('refuses a size of %s', amount => {
    expect(() => put({ size: { amount, unit: 'gallon' } })).toThrow('whole number from 1 to 1000');
  });

  it('refuses a unit or a material that is not on the list', () => {
    expect(() => put({ size: { amount: 5, unit: 'furlong' as never } })).toThrow('unit');
    expect(() => put({ material: 'bamboo' as never })).toThrow('material');
  });
});

describe('the fungus layer on a Plant (issue #211)', () => {
  it('is a Layer a Plant can be given when added or changed, and nothing else off the list is', () => {
    const input = { guideId: 'shiitake', areaId: 'a1', name: 'Logs', stage: 'vegetative' as const };
    const made = (planAddPlant([area()], { ...input, layer: 'fungus' }, guideTasks, today, ctx())[0] as { put: Plant }).put;
    expect(made.layer).toBe('fungus');
    expect(() => planAddPlant([area()], { ...input, layer: 'mushroom' as never }, guideTasks, today, ctx())).toThrow('Layer');
    const [change] = planUpdatePlant([plant()], [area()], 'p1', { name: 'Logs', areaId: 'a1', layer: 'fungus' }, ctx());
    expect((change as { put: Plant }).put.layer).toBe('fungus');
  });
});

describe('planUpdatePlant', () => {
  it('changes name, Area and Layer, and clears the Layer override', () => {
    const [change] = planUpdatePlant([plant({ layer: 'shrub' })], [area(), area({ id: 'a2' })], 'p1', { name: 'B2', areaId: 'a2' }, ctx());
    const put = (change as { put: Plant }).put;
    expect(put).toMatchObject({ name: 'B2', areaId: 'a2' });
    expect(put.layer).toBeUndefined();
  });
});

describe('planSetStage', () => {
  it('dates open Tasks again for the new Stage and does nothing for the same one', () => {
    const tasks = [task()];
    const same = planSetStage([plant()], tasks, [], 'p1', 'vegetative', guideTasks, today, ctx());
    expect(same).toEqual([]);
    const tasksDormant = { water: { everyDays: 3, byStage: { dormant: 30 } }, feed: { everyDays: 14, pausedStages: ['dormant' as const] } };
    const changes = planSetStage([plant()], [task(), task({ id: 't2', kind: 'feed', recurrence: tasksDormant.feed })], [], 'p1', 'dormant', tasksDormant, today, ctx());
    expect(puts(changes, 'plant')[0]).toMatchObject({ stage: 'dormant' });
    const out = puts(changes, 'task');
    expect(out.find(t => t.kind === 'feed')).toMatchObject({ status: 'cancelled' });
    expect(out.find(t => t.kind === 'water')?.dueDate).toBe('2026-03-31');
  });
});

describe('remove, restore and delete', () => {
  it('removal keeps the Plant and cancels its open Tasks', () => {
    const changes = planRemovePlant([plant()], [task(), task({ id: 't9', plantId: 'other' })], 'p1', { date: '2026-03-09', reason: 'died' }, today, ctx());
    expect(puts(changes, 'plant')[0]).toMatchObject({ removedOn: '2026-03-09', removalReason: 'died' });
    expect(puts(changes, 'task')).toEqual([expect.objectContaining({ id: 't1', status: 'cancelled' })]);
    expect(() => planRemovePlant([plant()], [], 'p1', { date: '2026-04-01', reason: 'died' }, today, ctx())).toThrow('future');
    expect(() => planRemovePlant([plant({ removedOn: '2026-03-01' })], [], 'p1', { date: today, reason: 'died' }, today, ctx())).toThrow('already');
  });

  it('putting back clears the removal and starts Tasks again', () => {
    const removed = plant({ removedOn: '2026-03-09', removalReason: 'died' });
    const changes = planRestorePlant([removed], [task({ status: 'cancelled' })], [], 'p1', guideTasks, today, ctx());
    const back = puts(changes, 'plant')[0];
    expect(back.removedOn).toBeUndefined();
    expect(puts(changes, 'task').some(t => t.status === 'open')).toBe(true);
  });

  it('delete tombstones the Plant, its Tasks and its Log Entries only', () => {
    const entry = (id: string, plantId: string): LogEntry => ({ id, ...stamp, date: '2026-03-02', kind: 'water', plantId });
    const changes = planDeletePlant([plant()], [task(), task({ id: 't9', plantId: 'other' })], [entry('e1', 'p1'), entry('e2', 'other')], [], 'p1', ctx());
    expect(changes.map(c => ('put' in c ? `${c.store}:${c.put.id}:${c.put.deletedAt ? 'gone' : 'live'}` : 'delete'))).toEqual([
      'plant:p1:gone',
      'task:t1:gone',
      'logEntry:e1:gone',
    ]);
  });
});

describe('lastDoneOf', () => {
  it('takes the latest date per care kind and ignores notes and deleted entries', () => {
    const e = (id: string, kind: LogEntry['kind'], date: string, deletedAt?: string): LogEntry => ({ id, ...stamp, date, kind, plantId: 'p1', ...(deletedAt && { deletedAt }) });
    expect(lastDoneOf('p1', [e('1', 'water', '2026-03-01'), e('2', 'water', '2026-03-05'), e('3', 'note', '2026-03-09'), e('4', 'feed', '2026-03-08', 'x')])).toEqual({ water: '2026-03-05' });
  });
});

const apply = <R extends { id: string }>(records: R[], changes: Change[], store: string): R[] => {
  const out = new Map(records.map(r => [r.id, r]));
  for (const c of changes) if (c.store === store && 'put' in c) out.set(c.put.id, c.put as unknown as R);
  return [...out.values()];
};

describe('planCareForPlant', () => {
  it('closes the open Task and starts the next from the real date', () => {
    const changes = planCareForPlant([plant()], [task({ dueDate: '2026-03-08' })], [], 'p1', { kind: 'water', date: '2026-03-09' }, guideTasks, today, ctx());
    expect(puts(changes, 'logEntry')[0]).toMatchObject({ kind: 'water', date: '2026-03-09', plantId: 'p1', taskId: 't1' });
    const tasks = puts(changes, 'task');
    expect(tasks.find(t => t.id === 't1')).toMatchObject({ status: 'done' });
    expect(tasks.find(t => t.id !== 't1')).toMatchObject({ status: 'open', dueDate: '2026-03-12' });
  });

  it('logs care with no open Task, and refuses the future and a removed Plant', () => {
    const changes = planCareForPlant([plant()], [], [], 'p1', { kind: 'water', date: today }, guideTasks, today, ctx());
    expect(puts(changes, 'logEntry')).toHaveLength(1);
    expect(puts(changes, 'task')).toHaveLength(1);
    expect(() => planCareForPlant([plant()], [], [], 'p1', { kind: 'water', date: '2026-03-11' }, guideTasks, today, ctx())).toThrow('future');
    expect(() => planCareForPlant([plant({ removedOn: today })], [], [], 'p1', { kind: 'water', date: today }, guideTasks, today, ctx())).toThrow('removed');
  });

  it('a harvest keeps its part and amount, and no other kind does', () => {
    const harvest = planCareForPlant([plant()], [], [], 'p1', { kind: 'harvest', date: today, part: 'fruit', amount: 2, unit: 'lb' }, guideTasks, today, ctx());
    expect(puts(harvest, 'logEntry')[0]).toMatchObject({ part: 'fruit', amount: 2, unit: 'lb' });
    const water = planCareForPlant([plant()], [], [], 'p1', { kind: 'water', date: today, part: 'fruit', amount: 2 }, guideTasks, today, ctx());
    expect(puts(water, 'logEntry')[0]).not.toHaveProperty('part');
    expect(() => planCareForPlant([plant()], [], [], 'p1', { kind: 'harvest', date: today, amount: 0 }, guideTasks, today, ctx())).toThrow('amount');
  });
});

describe('planCareForArea', () => {
  it('writes one entry per Plant still growing in the Area', () => {
    const plants = [plant(), plant({ id: 'p2' }), plant({ id: 'p3', removedOn: today }), plant({ id: 'p4', areaId: 'other' })];
    const changes = planCareForArea(plants, [], [], 'a1', { kind: 'water', date: today }, () => guideTasks, today, ctx());
    expect(puts(changes, 'logEntry').map(e => e.plantId).sort()).toEqual(['p1', 'p2']);
    expect(() => planCareForArea([], [], [], 'a1', { kind: 'water', date: today }, () => guideTasks, today, ctx())).toThrow('no Plants');
  });
});

describe('planUndoLog', () => {
  it('puts the state back: entry gone, Task open again, follow-up Task gone', () => {
    const before = [task({ dueDate: '2026-03-08' })];
    const done = planCareForPlant([plant()], before, [], 'p1', { kind: 'water', date: today }, guideTasks, today, ctx());
    const tasks = apply(before, done, 'task');
    const entries = apply([] as LogEntry[], done, 'logEntry');
    const undo = planUndoLog(tasks, entries, entries[0].id, ctx());
    const after = apply(tasks, undo, 'task').filter(t => !t.deletedAt);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: 't1', status: 'open', dueDate: '2026-03-08' });
    expect(after[0]).not.toHaveProperty('logEntryId');
    expect(puts(undo, 'logEntry')[0]).toHaveProperty('deletedAt');
  });

  it('is refused once the follow-up Task has been completed', () => {
    const first = planCareForPlant([plant()], [task()], [], 'p1', { kind: 'water', date: '2026-03-08' }, guideTasks, today, ctx());
    let tasks = apply([task()], first, 'task');
    let entries = apply([] as LogEntry[], first, 'logEntry');
    const later = planCareForPlant([plant()], tasks, entries, 'p1', { kind: 'water', date: today }, guideTasks, today, { now: '2026-03-10T10:00:00.000Z', newId: () => `x-${++n}` });
    tasks = apply(tasks, later, 'task');
    entries = apply(entries, later, 'logEntry');
    const firstEntry = entries.find(e => e.date === '2026-03-08')!;
    expect(() => planUndoLog(tasks, entries, firstEntry.id, ctx())).toThrow('Later care');
  });

  it('a backdated entry that changed no Task undoes by itself', () => {
    const first = planCareForPlant([plant()], [], [], 'p1', { kind: 'water', date: today }, guideTasks, today, ctx());
    const tasks = apply([] as Task[], first, 'task');
    const entries = apply([] as LogEntry[], first, 'logEntry');
    const old = planCareForPlant([plant()], tasks, entries, 'p1', { kind: 'water', date: '2026-03-01' }, guideTasks, today, { now: '2026-03-10T11:00:00.000Z', newId: () => `y-${++n}` });
    const entries2 = apply(entries, old, 'logEntry');
    const oldEntry = entries2.find(e => e.date === '2026-03-01')!;
    expect(planUndoLog(tasks, entries2, oldEntry.id, ctx())).toHaveLength(1);
  });
});

describe('Today batches', () => {
  it('logs care for the chosen Plants only', () => {
    const plants = [plant(), plant({ id: 'p2' }), plant({ id: 'p3' })];
    const changes = planCareForPlants(plants, [], [], ['p1', 'p3'], { kind: 'water', date: today }, () => guideTasks, today, ctx());
    expect(puts(changes, 'logEntry').map(e => e.plantId).sort()).toEqual(['p1', 'p3']);
  });

  it('skip closes the Task with no Log Entry and starts the next one interval from today', () => {
    const changes = planSkipTasks([plant()], [task({ dueDate: '2026-03-05' })], ['t1'], () => guideTasks, today, ctx());
    expect(puts(changes, 'logEntry')).toHaveLength(0);
    expect(puts(changes, 'task').find(t => t.id === 't1')).toMatchObject({ status: 'skipped' });
    expect(puts(changes, 'task').find(t => t.id !== 't1')).toMatchObject({ status: 'open', dueDate: '2026-03-13' });
    expect(() => planSkipTasks([plant()], [task({ status: 'done' })], ['t1'], () => guideTasks, today, ctx())).toThrow('no longer open');
  });

  it('undoing a skip opens the Task again and drops the next one', () => {
    const before = [task()];
    const skipped = planSkipTasks([plant()], before, ['t1'], () => guideTasks, today, ctx());
    const tasks = apply(before, skipped, 'task');
    const after = apply(tasks, planUndoSkip(tasks, ['t1'], ctx()), 'task').filter(t => !t.deletedAt);
    expect(after).toEqual([expect.objectContaining({ id: 't1', status: 'open' })]);
  });

  it('snooze hides until a later day, and undo restores the earlier state', () => {
    const changes = planSnoozeTasks([task()], ['t1'], '2026-03-11', today, ctx());
    const snoozed = apply([task()], changes, 'task');
    expect(snoozed[0].snoozedUntil).toBe('2026-03-11');
    expect(() => planSnoozeTasks([task()], ['t1'], today, today, ctx())).toThrow('later day');
    const back = apply(snoozed, planUnsnooze(snoozed, { t1: undefined }, ctx()), 'task');
    expect(back[0]).not.toHaveProperty('snoozedUntil');
    const again = apply(snoozed, planUnsnooze(snoozed, { t1: '2026-03-20' }, ctx()), 'task');
    expect(again[0].snoozedUntil).toBe('2026-03-20');
  });
});

describe('planCountRainFor', () => {
  const outside = area();
  const roof = area({ id: 'a2', sheltered: true });
  const plants = [plant(), plant({ id: 'p2', areaId: 'a2' }), plant({ id: 'p3', removedOn: '2026-03-01' })];

  it('waters, dated the day it fell, every growing Plant outdoors with an open water Task, due or not', () => {
    const tasks = [task({ dueDate: '2026-03-20' }), task({ id: 't2', plantId: 'p2' }), task({ id: 't3', plantId: 'p3' })];
    const changes = planCountRainFor(plants, [outside, roof], tasks, [], '2026-03-09', () => guideTasks, today, ctx());
    const entries = puts(changes, 'logEntry');
    expect(entries).toEqual([expect.objectContaining({ plantId: 'p1', date: '2026-03-09', kind: 'water', source: 'rain' })]);
    expect(puts(changes, 'task').find(t => t.id === 't1')).toMatchObject({ status: 'done' });
  });

  it('does nothing for Plants with no open water Task, and refuses a future day', () => {
    expect(planCountRainFor(plants, [outside], [], [], today, () => guideTasks, today, ctx())).toEqual([]);
    expect(() => planCountRainFor(plants, [outside], [], [], '2026-03-11', () => guideTasks, today, ctx())).toThrow('not come');
  });
});
