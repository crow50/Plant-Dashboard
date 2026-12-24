import { describe, expect, it } from 'vitest';
import {
  lastDoneOf,
  planAddPlant,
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
    const changes = planDeletePlant([plant()], [task(), task({ id: 't9', plantId: 'other' })], [entry('e1', 'p1'), entry('e2', 'other')], 'p1', ctx());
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
