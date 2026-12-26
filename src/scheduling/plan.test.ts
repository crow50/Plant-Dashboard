import { describe, expect, it } from 'vitest';
import type { Area, Change, LogEntry, Task } from '../db/records';
import {
  isOnToday,
  planAreaLog,
  planAreaTasks,
  planCountRain,
  overdueDays,
  planAddPlantTasks,
  planLogCare,
  planReplan,
  planSkip,
  planSnooze,
  snoozeOptions,
  type SchedulingPlant,
} from './plan';

const today = '2026-03-10';
let counter = 0;
const ctx = () => {
  counter = 0;
  return { now: '2026-03-10T09:00:00.000Z', newId: () => `id-${++counter}` };
};

const plant = (overrides: Partial<SchedulingPlant> = {}): SchedulingPlant => ({
  id: 'p1',
  areaId: 'a1',
  stage: 'vegetative',
  recurrence: { water: { everyDays: 3 }, feed: { everyDays: 14 }, inspect: { everyDays: 7 } },
  ...overrides,
});

/** The Tasks a plan puts, by kind. */
const puts = (changes: Change[]) =>
  Object.fromEntries(
    changes.flatMap(change => ('put' in change && change.store === 'task' ? [[change.put.kind, change.put]] : [])),
  ) as Record<string, Task>;

describe('adding a Plant', () => {
  it('makes one open Task per recurrence kind, water due today and the rest one interval out', () => {
    const tasks = puts(planAddPlantTasks({ plant: plant() }, today, ctx()));

    expect(Object.keys(tasks).sort()).toEqual(['feed', 'inspect', 'water']);
    expect(planAddPlantTasks({ plant: plant() }, today, ctx())).toHaveLength(3);
    expect(tasks.water).toMatchObject({ plantId: 'p1', status: 'open', dueDate: '2026-03-10', recurrence: { everyDays: 3 } });
    expect(tasks.feed.dueDate).toBe('2026-03-24');
    expect(tasks.inspect.dueDate).toBe('2026-03-17');
  });

  it('stamps ids and timestamps', () => {
    const tasks = puts(planAddPlantTasks({ plant: plant() }, today, ctx()));

    expect(new Set(Object.values(tasks).map(task => task.id)).size).toBe(3);
    expect(tasks.water.createdAt).toBe('2026-03-10T09:00:00.000Z');
    expect(tasks.water.updatedAt).toBe('2026-03-10T09:00:00.000Z');
  });

  it('counts from a last done date when one is given, never landing in the past', () => {
    const tasks = puts(
      planAddPlantTasks({ plant: plant(), lastDone: { water: '2026-03-09', feed: '2026-03-01', inspect: '2026-01-01' } }, today, ctx()),
    );

    expect(tasks.water.dueDate).toBe('2026-03-12');
    expect(tasks.feed.dueDate).toBe('2026-03-15');
    expect(tasks.inspect.dueDate).toBe('2026-03-10');
  });

  it('makes no Task for a kind the Plant Guide leaves out, or pauses in the Stage', () => {
    const dormant = plant({
      stage: 'dormant',
      recurrence: { harvest: { everyDays: 3, pausedStages: ['dormant'] }, feed: { everyDays: 14 } },
    });
    const tasks = puts(planAddPlantTasks({ plant: dormant }, today, ctx()));

    expect(Object.keys(tasks)).toEqual(['feed']);
  });

  it('puts a Task outside its seasonal window at the start of the window', () => {
    const seasonal = plant({ recurrence: { feed: { everyDays: 14, window: { from: 4, to: 9 } } } });
    const tasks = puts(planAddPlantTasks({ plant: seasonal }, today, ctx()));

    expect(tasks.feed.dueDate).toBe('2026-04-01');
  });

  it('is due today for water, whatever the season or Stage', () => {
    const seasonal = plant({
      stage: 'dormant',
      recurrence: { water: { everyDays: 3, window: { from: 4, to: 9 }, byStage: { vegetative: 2 } } },
    });
    const tasks = puts(planAddPlantTasks({ plant: seasonal }, today, ctx()));

    expect(tasks.water.dueDate).toBe(today);
  });

  it('puts a kind that is not water outside its window at the window start', () => {
    const seasonal = plant({ recurrence: { inspect: { everyDays: 3, window: { from: 4, to: 9 } } } });
    const tasks = puts(planAddPlantTasks({ plant: seasonal }, today, ctx()));

    expect(tasks.inspect.dueDate).toBe('2026-04-01');
  });
});

const task = (overrides: Partial<Task> = {}): Task => ({
  id: 't-water',
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-01T00:00:00.000Z',
  plantId: 'p1',
  kind: 'water',
  dueDate: '2026-03-10',
  status: 'open',
  recurrence: { everyDays: 3 },
  ...overrides,
});

const entry = (overrides: Partial<LogEntry> = {}): LogEntry => ({
  id: 'e-old',
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-01T00:00:00.000Z',
  date: '2026-03-01',
  kind: 'water',
  plantId: 'p1',
  ...overrides,
});

const putLog = (changes: Change[]) =>
  changes.flatMap(c => ('put' in c && c.store === 'logEntry' ? [c.put] : []))[0];
const putTasks = (changes: Change[]) =>
  changes.flatMap(c => ('put' in c && c.store === 'task' ? [c.put] : []));

describe('logging care', () => {
  const water = { plant: plant(), kind: 'water', date: today } as const;

  it('writes a Log Entry, closes the open Task as done, and makes the next one from that date', () => {
    const changes = planLogCare(water, { tasks: [task()], logEntries: [] }, today, ctx());

    const log = putLog(changes);
    expect(log).toMatchObject({ kind: 'water', date: today, plantId: 'p1', taskId: 't-water' });
    const [closed, next] = putTasks(changes);
    expect(closed).toMatchObject({ id: 't-water', status: 'done', logEntryId: log.id, updatedAt: '2026-03-10T09:00:00.000Z' });
    expect(next).toMatchObject({ plantId: 'p1', kind: 'water', status: 'open', dueDate: '2026-03-13', recurrence: { everyDays: 3 } });
    expect(next.id).not.toBe('t-water');
  });

  it('counts the next Task from a backdated date, never in the past', () => {
    const open = { tasks: [task()], logEntries: [] };

    const recent = planLogCare({ ...water, date: '2026-03-09' }, open, today, ctx());
    expect(putTasks(recent)[1].dueDate).toBe('2026-03-12');

    const old = planLogCare({ ...water, date: '2026-02-01' }, open, today, ctx());
    expect(putTasks(old)[1].dueDate).toBe('2026-03-10');
  });

  it('refuses a date after today', () => {
    expect(() => planLogCare({ ...water, date: '2026-03-11' }, { tasks: [], logEntries: [] }, today, ctx())).toThrow(
      'in the future',
    );
  });

  it('lets a snoozed Task be closed like any other, and leaves other Plants and kinds alone', () => {
    const tasks = [
      task({ snoozedUntil: '2026-03-12' }),
      task({ id: 't-feed', kind: 'feed' }),
      task({ id: 't-other', plantId: 'p2' }),
    ];
    const changes = planLogCare(water, { tasks, logEntries: [] }, today, ctx());

    expect(putTasks(changes).map(t => t.id)).toContain('t-water');
    expect(putTasks(changes).map(t => t.id)).not.toContain('t-feed');
    expect(putTasks(changes).map(t => t.id)).not.toContain('t-other');
  });

  it('makes a fresh Task from the date when none is open', () => {
    const changes = planLogCare(water, { tasks: [task({ status: 'cancelled' })], logEntries: [] }, today, ctx());

    expect(putTasks(changes)).toHaveLength(1);
    expect(putTasks(changes)[0]).toMatchObject({ status: 'open', dueDate: '2026-03-13' });
  });

  it('leaves the open Task alone when a later dated entry of that kind already exists', () => {
    const changes = planLogCare(
      { ...water, date: '2026-03-05' },
      { tasks: [task({ dueDate: '2026-03-12' })], logEntries: [entry({ date: '2026-03-09' })] },
      today,
      ctx(),
    );

    expect(changes).toHaveLength(1);
    expect(putLog(changes)).toMatchObject({ date: '2026-03-05' });
    expect(putLog(changes).taskId).toBeUndefined();
  });

  it('leaves the open Task alone when an entry of that kind already exists on the same date', () => {
    // Rain after a manual watering: the first entry already made the next Task.
    const changes = planLogCare(
      { ...water, source: 'rain' },
      { tasks: [task({ dueDate: '2026-03-13' })], logEntries: [entry({ date: today })] },
      today,
      ctx(),
    );

    expect(changes).toHaveLength(1);
    expect(putLog(changes).taskId).toBeUndefined();
  });

  it('ignores earlier entries of other kinds, Plants and deleted entries when deciding which is latest', () => {
    const logEntries = [
      entry({ id: 'a', kind: 'feed', date: '2026-03-09' }),
      entry({ id: 'b', plantId: 'p2', date: '2026-03-09' }),
      entry({ id: 'c', date: '2026-03-09', deletedAt: '2026-03-09T00:00:00.000Z' }),
    ];
    const changes = planLogCare({ ...water, date: '2026-03-05' }, { tasks: [task()], logEntries }, today, ctx());

    expect(putTasks(changes)[0]).toMatchObject({ id: 't-water', status: 'done' });
  });

  it('closes a one-off Task and makes no next one', () => {
    const changes = planLogCare(water, { tasks: [task({ recurrence: null })], logEntries: [] }, today, ctx());

    expect(putTasks(changes)).toHaveLength(1);
    expect(putTasks(changes)[0].status).toBe('done');
  });

  it('writes only the entry for a kind the Plant has no recurrence for', () => {
    const changes = planLogCare(
      { plant: plant({ recurrence: {} }), kind: 'harvest', date: today },
      { tasks: [], logEntries: [] },
      today,
      ctx(),
    );

    expect(changes).toHaveLength(1);
    expect(putLog(changes).kind).toBe('harvest');
  });

  it('never touches Tasks for stage, move and note entries', () => {
    for (const kind of ['stage', 'move', 'note'] as const) {
      const changes = planLogCare({ plant: plant(), kind, date: today }, { tasks: [task()], logEntries: [] }, today, ctx());
      expect(changes).toHaveLength(1);
      expect(changes[0].store).toBe('logEntry');
    }
  });

  it('records a note and a rain source on the entry', () => {
    const changes = planLogCare(
      { ...water, source: 'rain', note: 'Heavy shower' },
      { tasks: [], logEntries: [] },
      today,
      ctx(),
    );

    expect(putLog(changes)).toMatchObject({ source: 'rain', note: 'Heavy shower' });
  });

  it('makes no next Task when the guide pauses the kind in the Plant\'s Stage', () => {
    const dormant = plant({ stage: 'dormant', recurrence: { feed: { everyDays: 3, pausedStages: ['dormant'] } } });
    const feed = task({ id: 't-feed', kind: 'feed' });
    const changes = planLogCare({ plant: dormant, kind: 'feed', date: today }, { tasks: [feed], logEntries: [] }, today, ctx());

    expect(putTasks(changes)).toHaveLength(1);
  });

  it('makes the next water Task even when the Stage has no interval for it', () => {
    const dormant = plant({ stage: 'dormant', recurrence: { water: { everyDays: 3, byStage: { vegetative: 2 } } } });
    const changes = planLogCare({ plant: dormant, kind: 'water', date: today }, { tasks: [task()], logEntries: [] }, today, ctx());

    expect(putTasks(changes)[1].dueDate).toBe('2026-03-13');
  });
});

describe('Skip', () => {
  it('closes the Task as skipped with no Log Entry, and the next one is an interval after today', () => {
    const changes = planSkip(task({ dueDate: '2026-03-05' }), plant(), today, ctx());

    expect(changes.map(c => c.store)).toEqual(['task', 'task']);
    const [closed, next] = putTasks(changes);
    expect(closed).toMatchObject({ id: 't-water', status: 'skipped', updatedAt: '2026-03-10T09:00:00.000Z' });
    expect(closed.logEntryId).toBeUndefined();
    expect(next).toMatchObject({ status: 'open', kind: 'water', dueDate: '2026-03-13' });
  });

  it('makes no next Task for a one-off', () => {
    const changes = planSkip(task({ recurrence: null }), plant(), today, ctx());

    expect(putTasks(changes)).toHaveLength(1);
  });

  it('refuses a Plant the Task does not belong to', () => {
    expect(() => planSkip(task(), plant({ id: 'p2' }), today, ctx())).toThrow('another Plant');
  });

  it('refuses a Task that is not open', () => {
    expect(() => planSkip(task({ status: 'done' }), plant(), today, ctx())).toThrow('not open');
  });
});

describe('Snooze', () => {
  it('keeps the same Task, with the date it is hidden until, and its due date untouched', () => {
    const changes = planSnooze(task({ dueDate: '2026-03-05' }), '2026-03-13', today, ctx());

    expect(changes).toEqual([
      {
        store: 'task',
        put: { ...task({ dueDate: '2026-03-05' }), snoozedUntil: '2026-03-13', updatedAt: '2026-03-10T09:00:00.000Z' },
      },
    ]);
  });

  it('must hide the Task until a later day, and only an open Task', () => {
    expect(() => planSnooze(task(), today, today, ctx())).toThrow('later day');
    expect(() => planSnooze(task({ status: 'skipped' }), '2026-03-12', today, ctx())).toThrow('not open');
  });

  it('offers tomorrow, 3 days and a week', () => {
    expect(snoozeOptions('2026-12-29')).toEqual(['2026-12-30', '2027-01-01', '2027-01-05']);
  });
});

describe('what is on Today', () => {
  it('is an open Task due today or earlier', () => {
    expect(isOnToday(task({ dueDate: today }), today)).toBe(true);
    expect(isOnToday(task({ dueDate: '2026-03-01' }), today)).toBe(true);
    expect(isOnToday(task({ dueDate: '2026-03-11' }), today)).toBe(false);
    expect(isOnToday(task({ status: 'done' }), today)).toBe(false);
  });

  it('hides a snoozed Task until its day, then shows it again', () => {
    const snoozed = task({ dueDate: '2026-03-01', snoozedUntil: '2026-03-12' });

    expect(isOnToday(snoozed, '2026-03-11')).toBe(false);
    expect(isOnToday(snoozed, '2026-03-12')).toBe(true);
  });

  it('counts a snoozed Task overdue from its original date', () => {
    const snoozed = task({ dueDate: '2026-03-05', snoozedUntil: '2026-03-12' });

    expect(overdueDays(snoozed, '2026-03-11')).toBe(6);
    expect(overdueDays(task({ dueDate: today }), today)).toBe(0);
    expect(overdueDays(task({ dueDate: '2026-03-20' }), today)).toBe(0);
  });
});

describe('re-planning after a Stage change or an override edit', () => {
  const base = { lastDone: { water: '2026-03-08' }, addedOn: '2026-03-01' };

  it('moves the open Task to last done plus the new interval', () => {
    const changes = planReplan(
      { ...base, plant: plant({ recurrence: { water: { everyDays: 5 } } }), tasks: [task({ dueDate: '2026-03-11' })] },
      today,
      ctx(),
    );

    expect(putTasks(changes)).toEqual([
      { ...task(), dueDate: '2026-03-13', recurrence: { everyDays: 5 }, updatedAt: '2026-03-10T09:00:00.000Z' },
    ]);
  });

  it('counts from the date the Plant was added when nothing was ever done, floored at today', () => {
    const changes = planReplan(
      { plant: plant({ recurrence: { water: { everyDays: 2 } } }), tasks: [task()], addedOn: '2026-03-01' },
      today,
      ctx(),
    );

    expect(putTasks(changes)[0].dueDate).toBe('2026-03-10');
  });

  it('keeps a snooze', () => {
    const changes = planReplan(
      { ...base, plant: plant({ recurrence: { water: { everyDays: 9 } } }), tasks: [task({ snoozedUntil: '2026-03-12' })] },
      today,
      ctx(),
    );

    expect(putTasks(changes)[0]).toMatchObject({ dueDate: '2026-03-17', snoozedUntil: '2026-03-12' });
  });

  it('changes nothing when nothing changes', () => {
    const changes = planReplan(
      { ...base, plant: plant({ recurrence: { water: { everyDays: 3 } } }), tasks: [task({ dueDate: '2026-03-11' })] },
      today,
      ctx(),
    );

    expect(changes).toEqual([]);
  });

  it('cancels the open Task of a kind the guide pauses in the new Stage', () => {
    const dormant = plant({ stage: 'dormant', recurrence: { feed: { everyDays: 3, pausedStages: ['dormant'] } } });
    const feed = task({ id: 't-feed', kind: 'feed' });
    const changes = planReplan({ ...base, plant: dormant, tasks: [feed] }, today, ctx());

    expect(putTasks(changes)).toEqual([{ ...feed, status: 'cancelled', updatedAt: '2026-03-10T09:00:00.000Z' }]);
  });

  it('makes a fresh Task from the last done date when the cause is reversed, never in the past', () => {
    const awake = plant({ stage: 'vegetative', recurrence: { feed: { everyDays: 3, byStage: { vegetative: 3 } } } });
    const changes = planReplan(
      { ...base, lastDone: { feed: '2026-01-05' }, plant: awake, tasks: [task({ id: 't-feed', kind: 'feed', status: 'cancelled' })] },
      today,
      ctx(),
    );

    expect(putTasks(changes)).toHaveLength(1);
    expect(putTasks(changes)[0]).toMatchObject({ status: 'open', kind: 'feed', dueDate: '2026-03-10' });
  });

  it('keeps watering a dormant Plant, at the base interval when its Stage has no entry', () => {
    const dormant = plant({ stage: 'dormant', recurrence: { water: { everyDays: 5, byStage: { vegetative: 2 } } } });
    const changes = planReplan({ ...base, plant: dormant, tasks: [task({ dueDate: '2026-03-11' })] }, today, ctx());

    expect(putTasks(changes)).toEqual([
      { ...task(), dueDate: '2026-03-13', recurrence: { everyDays: 5, byStage: { vegetative: 2 } }, updatedAt: '2026-03-10T09:00:00.000Z' },
    ]);
  });

  it('leaves one-off Tasks and other Plants alone', () => {
    const tasks = [task({ recurrence: null, dueDate: '2026-04-01' }), task({ id: 'other', plantId: 'p2' })];
    const changes = planReplan({ ...base, plant: plant({ recurrence: {} }), tasks }, today, ctx());

    expect(changes).toEqual([]);
  });
});

describe('creating a Task for the Plants of an Area', () => {
  const plants = [plant({ id: 'p1' }), plant({ id: 'p2' }), plant({ id: 'p3' })];

  it('makes an ordinary Task for each Plant, one per Plant and kind', () => {
    const { changes, alreadyOpen } = planAreaTasks(
      { plants, kind: 'amend', dueDate: '2026-03-20', recurrence: null },
      [],
      ctx(),
    );

    const tasks = putTasks(changes);
    expect(tasks.map(t => t.plantId)).toEqual(['p1', 'p2', 'p3']);
    expect(tasks.every(t => t.kind === 'amend' && t.dueDate === '2026-03-20' && t.recurrence === null)).toBe(true);
    expect(new Set(tasks.map(t => t.id)).size).toBe(3);
    expect(alreadyOpen).toEqual([]);
  });

  it('passes a recurrence on, so each Plant renews its own series', () => {
    const { changes } = planAreaTasks(
      { plants: [plant()], kind: 'feed', dueDate: '2026-03-20', recurrence: { everyDays: 21 } },
      [],
      ctx(),
    );

    expect(putTasks(changes)[0].recurrence).toEqual({ everyDays: 21 });
  });

  it('makes one Task for a Plant ticked twice', () => {
    const { changes } = planAreaTasks(
      { plants: [plants[0], plants[0]], kind: 'amend', dueDate: '2026-03-20', recurrence: null },
      [],
      ctx(),
    );

    expect(putTasks(changes)).toHaveLength(1);
  });

  it('leaves a Plant that already has an open Task of that kind alone, and says so', () => {
    const { changes, alreadyOpen } = planAreaTasks(
      { plants, kind: 'water', dueDate: '2026-03-20', recurrence: null },
      [task({ plantId: 'p2' }), task({ id: 'done', plantId: 'p3', status: 'done' })],
      ctx(),
    );

    expect(putTasks(changes).map(t => t.plantId)).toEqual(['p1', 'p3']);
    expect(alreadyOpen).toEqual(['p2']);
  });
});

describe('logging care for the Plants of an Area', () => {
  it('writes one Log Entry per Plant and closes each Plant\'s own open Task', () => {
    const plants = [plant({ id: 'p1' }), plant({ id: 'p2' })];
    const tasks = [task({ id: 't1', plantId: 'p1' }), task({ id: 't2', plantId: 'p2', dueDate: '2026-03-12' })];
    const changes = planAreaLog({ plants, kind: 'amend', date: today, note: 'Mulched' }, { tasks, logEntries: [] }, today, ctx());

    const logs = changes.flatMap(c => ('put' in c && c.store === 'logEntry' ? [c.put] : []));
    expect(logs.map(l => [l.plantId, l.kind, l.note])).toEqual([
      ['p1', 'amend', 'Mulched'],
      ['p2', 'amend', 'Mulched'],
    ]);
    expect(new Set(logs.map(l => l.id)).size).toBe(2);
  });

  it('logs a Plant ticked twice once', () => {
    const changes = planAreaLog(
      { plants: [plant(), plant()], kind: 'water', date: today },
      { tasks: [task()], logEntries: [] },
      today,
      ctx(),
    );

    expect(changes.filter(c => c.store === 'logEntry')).toHaveLength(1);
    expect(putTasks(changes).filter(t => t.status === 'open')).toHaveLength(1);
  });

  it('makes each Plant\'s next Task from its own recurrence', () => {
    const plants = [
      plant({ id: 'p1', recurrence: { water: { everyDays: 2 } } }),
      plant({ id: 'p2', recurrence: { water: { everyDays: 5 } } }),
    ];
    const tasks = [task({ id: 't1', plantId: 'p1' }), task({ id: 't2', plantId: 'p2' })];
    const changes = planAreaLog({ plants, kind: 'water', date: today }, { tasks, logEntries: [] }, today, ctx());

    const next = putTasks(changes).filter(t => t.status === 'open');
    expect(next.map(t => [t.plantId, t.dueDate])).toEqual([
      ['p1', '2026-03-12'],
      ['p2', '2026-03-15'],
    ]);
  });
});

describe('counting rain as watering', () => {
  const area = (id: string, sheltered: boolean): Area => ({
    id,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    name: id,
    kind: 'bed',
    sheltered,
    heated: false,
    dismissedPairs: [],
  });
  const areas = [area('a1', false), area('greenhouse', true)];
  const plants = [
    plant({ id: 'p1', areaId: 'a1' }),
    plant({ id: 'p2', areaId: 'greenhouse' }),
    plant({ id: 'p3', areaId: 'a1' }),
    plant({ id: 'p4', areaId: 'gone' }),
  ];
  const tasks = [
    task({ id: 't1', plantId: 'p1', dueDate: '2026-03-12' }),
    task({ id: 't2', plantId: 'p2' }),
    task({ id: 't3', plantId: 'p3', kind: 'feed' }),
    task({ id: 't4', plantId: 'p4' }),
  ];

  it('waters the open water Tasks of Plants in unsheltered Areas, marked as rain, dated today', () => {
    const changes = planCountRain({ plants, areas, tasks, logEntries: [] }, today, ctx());

    const logs = changes.flatMap(c => ('put' in c && c.store === 'logEntry' ? [c.put] : []));
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ plantId: 'p1', kind: 'water', source: 'rain', date: today, taskId: 't1' });
    expect(putTasks(changes).map(t => [t.id, t.status])).toEqual([
      ['t1', 'done'],
      [expect.any(String), 'open'],
    ]);
    expect(putTasks(changes)[1].dueDate).toBe('2026-03-13');
  });

  it("reads a Plant's container before its Area: a pot under cover is not rained on, a pot in a greenhouse can be", () => {
    const covered = plant({ id: 'p5', areaId: 'a1', container: { sheltered: true } });
    const open = plant({ id: 'p6', areaId: 'greenhouse', container: { sheltered: false } });
    const more = [...tasks, task({ id: 't5', plantId: 'p5' }), task({ id: 't6', plantId: 'p6' })];
    const changes = planCountRain({ plants: [...plants, covered, open], areas, tasks: more, logEntries: [] }, today, ctx());
    const watered = changes.flatMap(c => ('put' in c && c.store === 'logEntry' ? [c.put.plantId] : []));
    expect(watered.sort()).toEqual(['p1', 'p6']);
  });

  it('does nothing when no Plant qualifies', () => {
    expect(planCountRain({ plants: [plants[1]], areas, tasks, logEntries: [] }, today, ctx())).toEqual([]);
  });

  it('ignores a deleted Area', () => {
    const deleted = [{ ...area('a1', false), deletedAt: '2026-03-01T00:00:00.000Z' }];

    expect(planCountRain({ plants: [plants[0]], areas: deleted, tasks, logEntries: [] }, today, ctx())).toEqual([]);
  });
});
