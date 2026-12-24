import { describe, expect, it } from 'vitest';
import { giveBack, planDismissShortfall, previewDraw, splitAmount } from './draw';
import { planCareForArea, planCareForPlant, planDeletePlant, planUndoLogs } from './plantPlanners';
import type { Change, LogEntry, Plant, Supply, Task } from './records';

const today = '2026-03-10';
let n = 0;
const ctx = () => ({ now: '2026-03-10T09:00:00.000Z', newId: () => `id-${++n}` });
const stamp = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const plant = (id: string): Plant => ({ id, ...stamp, guideId: 'g', areaId: 'a1', name: id, stage: 'vegetative', addedOn: '2026-03-01' });
const supply = (over: Partial<Supply> = {}): Supply => ({ id: 's1', ...stamp, name: 'Feather meal', category: 'fertilizer', unit: 'lb', quantity: 4, ...over });
const guideTasks = { water: { everyDays: 3 } };
const puts = (changes: Change[], store: string) => changes.flatMap(c => (c.store === store && 'put' in c ? [c.put] : [])) as unknown as Record<string, unknown>[];
const apply = <R extends { id: string }>(records: R[], changes: Change[], store: string) => {
  const out = new Map(records.map(r => [r.id, r]));
  for (const c of changes) if (c.store === store && 'put' in c) out.set(c.put.id, c.put as unknown as R);
  return [...out.values()];
};

describe('previewDraw', () => {
  it('converts within a group and says what is left', () => {
    expect(previewDraw(supply(), 16, 'oz')).toEqual({ want: 1, left: 3, short: 0 });
  });
  it('floors at zero and reports the shortfall', () => {
    expect(previewDraw(supply({ quantity: 0.5 }), 1, 'lb')).toEqual({ want: 1, left: 0, short: 0.5 });
  });
  it('is null across groups with no density, and works with one', () => {
    expect(previewDraw(supply(), 1, 'cup')).toBeNull();
    expect(previewDraw(supply({ density: 0.5 }), 1, 'cup')).not.toBeNull();
  });
});

describe('splitAmount', () => {
  it('shares a total and lets the last absorb rounding', () => {
    expect(splitAmount(1, 3)).toEqual([0.333, 0.333, 0.334]);
    expect(splitAmount(3, 3)).toEqual([1, 1, 1]);
  });
});

describe('feeding a Plant', () => {
  const feed = (s: Supply, amount: number, unit: 'lb' | 'oz' = 'lb') =>
    planCareForPlant([plant('p1')], [], [], 'p1', { kind: 'feed', date: today }, guideTasks, today, ctx(), { supplies: [s], supplyId: s.id, amount, unit });

  it('records what was drawn and takes it off the stock', () => {
    const changes = feed(supply(), 8, 'oz');
    expect(puts(changes, 'logEntry')[0]).toMatchObject({ supplyId: 's1', drawn: { amount: 8, unit: 'oz' }, stockDrawn: 0.5 });
    expect(puts(changes, 'supply')[0]).toMatchObject({ quantity: 3.5 });
  });

  it('records a shortfall when the Shed has too little, and the stock stops at 0', () => {
    const changes = feed(supply({ quantity: 0.25 }), 1);
    expect(puts(changes, 'logEntry')[0]).toMatchObject({ stockDrawn: 0.25, shortfall: 0.75 });
    expect(puts(changes, 'supply')[0]).toMatchObject({ quantity: 0 });
  });

  it('draws nothing for water or harvest, and never from a tool', () => {
    expect(() =>
      planCareForPlant([plant('p1')], [], [], 'p1', { kind: 'water', date: today }, guideTasks, today, ctx(), { supplies: [supply()], supplyId: 's1', amount: 1, unit: 'lb' }),
    ).toThrow('Only feed and amend');
    expect(() => feed(supply({ category: 'tool', unit: 'each' }), 1)).toThrow('counted by hand');
  });

  it('refuses an amount in another group without a density', () => {
    expect(() => planCareForPlant([plant('p1')], [], [], 'p1', { kind: 'feed', date: today }, guideTasks, today, ctx(), { supplies: [supply()], supplyId: 's1', amount: 1, unit: 'cup' })).toThrow('density');
  });

  it('logging with no Supply changes no stock', () => {
    const changes = planCareForPlant([plant('p1')], [], [], 'p1', { kind: 'feed', date: today }, guideTasks, today, ctx());
    expect(puts(changes, 'supply')).toHaveLength(0);
  });
});

describe('feeding a whole Area', () => {
  const plants = [plant('p1'), plant('p2'), plant('p3')];
  const area = (s: Supply, amount: number, mode: 'each' | 'whole') =>
    planCareForArea(plants, [], [], 'a1', { kind: 'feed', date: today }, () => guideTasks, today, ctx(), { supplies: [s], supplyId: s.id, amount, unit: 'lb', mode });

  it('"each" draws the amount per Plant, once from the Supply for the sum', () => {
    const changes = area(supply({ quantity: 4 }), 1, 'each');
    expect(puts(changes, 'logEntry').map(e => e.stockDrawn)).toEqual([1, 1, 1]);
    expect(puts(changes, 'supply')).toHaveLength(1);
    expect(puts(changes, 'supply')[0]).toMatchObject({ quantity: 1 });
  });

  it('"whole" shares the amount out, and a shortfall falls on the last Plants first drawn', () => {
    const changes = area(supply({ quantity: 1.5 }), 3, 'whole');
    const entries = puts(changes, 'logEntry');
    expect(entries.map(e => e.stockDrawn)).toEqual([1, 0.5, 0]);
    expect(entries.map(e => e.shortfall)).toEqual([undefined, 0.5, 1]);
    expect(puts(changes, 'supply')[0]).toMatchObject({ quantity: 0 });
  });
});

describe('giving stock back', () => {
  const fed = () => {
    const changes = planCareForPlant([plant('p1')], [], [], 'p1', { kind: 'feed', date: today }, guideTasks, today, ctx(), { supplies: [supply()], supplyId: 's1', amount: 1.5, unit: 'lb' });
    return { entries: apply([] as LogEntry[], changes, 'logEntry'), tasks: apply([] as Task[], changes, 'task'), shed: apply([supply()], changes, 'supply') };
  };

  it('undo returns exactly what the entry drew', () => {
    const { entries, tasks, shed } = fed();
    expect(shed[0].quantity).toBe(2.5);
    const back = apply(shed, planUndoLogs(tasks, entries, shed, [entries[0].id], ctx()), 'supply');
    expect(back[0].quantity).toBe(4);
  });

  it('undo after a shortfall returns only what was drawn', () => {
    const changes = planCareForPlant([plant('p1')], [], [], 'p1', { kind: 'feed', date: today }, guideTasks, today, ctx(), { supplies: [supply({ quantity: 1 })], supplyId: 's1', amount: 3, unit: 'lb' });
    const entries = apply([] as LogEntry[], changes, 'logEntry');
    const shed = apply([supply({ quantity: 1 })], changes, 'supply');
    expect(shed[0].quantity).toBe(0);
    const back = apply(shed, giveBack(shed, entries, ctx()), 'supply');
    expect(back[0].quantity).toBe(1);
  });

  it('deleting a Plant returns its stock', () => {
    const { entries, tasks, shed } = fed();
    const changes = planDeletePlant([plant('p1')], tasks, entries, shed, 'p1', ctx());
    expect(apply(shed, changes, 'supply')[0].quantity).toBe(4);
  });

  it('several entries on one Supply are given back together', () => {
    const e = (id: string, stockDrawn: number): LogEntry => ({ id, ...stamp, date: today, kind: 'feed', plantId: 'p1', supplyId: 's1', stockDrawn });
    const [change] = giveBack([supply({ quantity: 1 })], [e('a', 1), e('b', 0.5)], ctx());
    expect((change as { put: Supply }).put.quantity).toBe(2.5);
  });
});

describe('dismissing a shortfall', () => {
  it('marks it dismissed and keeps the record', () => {
    const entry: LogEntry = { id: 'e', ...stamp, date: today, kind: 'feed', shortfall: 1 };
    const [change] = planDismissShortfall([entry], 'e', ctx());
    expect((change as { put: LogEntry }).put).toMatchObject({ shortfall: 1, shortfallDismissed: true });
    expect(() => planDismissShortfall([{ ...entry, shortfall: undefined }], 'e', ctx())).toThrow('no shortfall');
  });
});
