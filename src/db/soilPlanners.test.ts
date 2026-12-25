import { describe, expect, it } from 'vitest';
import { latestTest, planCreateSoilTest, planDeleteSoilTest, planUpdateSoilTest, testsOf, type NewSoilTest } from './soilPlanners';
import type { Area, Change, SoilTest } from './records';

const today = '2026-03-10';
const ctx = { now: '2026-03-10T09:00:00.000Z', newId: () => 'new-id' };
const stamp = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const area = (id: string, over: Partial<Area> = {}): Area => ({ id, ...stamp, name: id, kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...over });
const input = (over: Partial<NewSoilTest> = {}): NewSoilTest => ({ areaId: 'a1', date: '2026-03-09', method: 'kit', ph: 6.2, ...over });
const test = (id: string, date: string, over: Partial<SoilTest> = {}): SoilTest => ({ id, ...stamp, areaId: 'a1', date, method: 'kit', ph: 6, ...over });
const put = (changes: Change[]) => (changes[0] as { put: SoilTest }).put;

describe('planCreateSoilTest', () => {
  it('records the readings, trims text and leaves out what was not given', () => {
    const made = put(planCreateSoilTest([area('a1')], input({ nitrogenPpm: 20, texture: ' sandy loam ', note: ' ', lab: 'ignored' }), today, ctx));
    expect(made).toEqual({ id: 'new-id', createdAt: ctx.now, updatedAt: ctx.now, areaId: 'a1', date: '2026-03-09', method: 'kit', ph: 6.2, nitrogenPpm: 20, texture: 'sandy loam' });
  });
  it('keeps the lab name only for a lab test', () => {
    expect(put(planCreateSoilTest([area('a1')], input({ method: 'lab', lab: ' Acme ' }), today, ctx))).toMatchObject({ method: 'lab', lab: 'Acme' });
  });
  it('is refused with no reading, a future date, a missing Area or an out-of-range value', () => {
    const a = [area('a1')];
    expect(() => planCreateSoilTest(a, input({ ph: undefined }), today, ctx)).toThrow('at least one');
    expect(() => planCreateSoilTest(a, input({ date: '2026-03-11' }), today, ctx)).toThrow('future');
    expect(() => planCreateSoilTest([], input(), today, ctx)).toThrow('Area');
    expect(() => planCreateSoilTest([area('a1', { deletedAt: 'x' })], input(), today, ctx)).toThrow('Area');
    expect(() => planCreateSoilTest(a, input({ ph: 15 }), today, ctx)).toThrow('pH');
    expect(() => planCreateSoilTest(a, input({ organicMatter: 101 }), today, ctx)).toThrow('Organic');
    expect(() => planCreateSoilTest(a, input({ potassiumPpm: -1 }), today, ctx)).toThrow('Potassium');
    expect(() => planCreateSoilTest(a, input({ ph: NaN }), today, ctx)).toThrow('pH');
    expect(() => planCreateSoilTest(a, input({ method: 'x' as never }), today, ctx)).toThrow('kit or lab');
  });
  it('a texture alone counts as a reading', () => {
    expect(planCreateSoilTest([area('a1')], input({ ph: undefined, texture: 'clay' }), today, ctx)).toHaveLength(1);
  });
});

describe('update and delete', () => {
  it('replaces the whole test but keeps its id and creation time', () => {
    const next = put(planUpdateSoilTest([test('t1', '2026-03-01', { nitrogenPpm: 9 })], [area('a1')], 't1', input({ ph: 5.5 }), today, ctx));
    expect(next).toMatchObject({ id: 't1', createdAt: stamp.createdAt, updatedAt: ctx.now, ph: 5.5 });
    expect(next).not.toHaveProperty('nitrogenPpm');
    expect(() => planUpdateSoilTest([], [area('a1')], 't1', input(), today, ctx)).toThrow('does not exist');
  });
  it('delete is a tombstone', () => {
    expect(put(planDeleteSoilTest([test('t1', '2026-03-01')], 't1', ctx))).toMatchObject({ deletedAt: ctx.now });
    expect(() => planDeleteSoilTest([test('t1', '2026-03-01', { deletedAt: 'x' })], 't1', ctx)).toThrow('does not exist');
  });
});

describe('latest test', () => {
  const tests = [test('old', '2026-01-01'), test('new', '2026-03-01'), test('same-day-later', '2026-03-01', { createdAt: '2026-03-02T00:00:00.000Z' }), test('gone', '2026-03-05', { deletedAt: 'x' }), test('other', '2026-03-09', { areaId: 'a2' })];
  it('lists an Area\'s tests newest first, by date then entry time, without deleted ones', () => {
    expect(testsOf(tests, 'a1').map(t => t.id)).toEqual(['same-day-later', 'new', 'old']);
  });
  it('shows an Area\'s own latest, else its parent\'s', () => {
    const parent = area('a1');
    const child = area('c', { parentAreaId: 'a1' });
    expect(latestTest(tests, parent, [parent, child])?.test.id).toBe('same-day-later');
    const inherited = latestTest(tests, child, [parent, child]);
    expect(inherited?.test.id).toBe('same-day-later');
    expect(inherited?.inheritedFrom?.id).toBe('a1');
    expect(latestTest([], child, [parent, child])).toBeUndefined();
    const lonely = area('x');
    expect(latestTest(tests, lonely, [lonely])).toBeUndefined();
  });
});
