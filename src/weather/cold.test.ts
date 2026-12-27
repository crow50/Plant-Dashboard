import { afterEach, describe, expect, it } from 'vitest';
import type { Area, Plant } from '../db/records';
import { coldAlerts, dismissNight, isHidden, loadDismissed, WATCH_MARGIN_F } from './cold';
import type { Hour } from './forecast';

afterEach(() => localStorage.clear());

const stamp = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const area = (id: string, over: Partial<Area> = {}): Area => ({ id, ...stamp, name: id, kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...over });
const plant = (id: string, areaId = 'bed', over: Partial<Plant> = {}): Plant => ({ id, ...stamp, guideId: id, areaId, name: id, stage: 'vegetative', addedOn: '2026-01-01', ...over });
// One reading at 11 PM stands for a whole night.
const night = (date: string, tempF: number): Hour => ({ time: `${date}T23:00`, tempF });
const at = (hour: number, day = 10) => new Date(2026, 0, day, hour, 30);
const today = '2026-01-10';
const noon = at(12);
const limits: Record<string, number | undefined> = { banana: 32, aloe: 28, mystery: undefined };
const limitOf = (p: Plant) => limits[p.guideId];

describe('coldAlerts', () => {
  it('is Danger at or below the limit and Watch within the margin above it', () => {
    const days = [night('2026-01-10', 32), night('2026-01-11', 32 + WATCH_MARGIN_F), night('2026-01-12', 32 + WATCH_MARGIN_F + 1)];
    const { alerts } = coldAlerts(days, noon, [plant('banana')], [area('bed')], limitOf);
    expect(alerts.map(a => [a.date, a.level])).toEqual([['2026-01-10', 'danger'], ['2026-01-11', 'watch']]);
  });

  it('looks only at the next three nights', () => {
    const days = [night('2026-01-13', 10), night('2026-01-09', 10)];
    expect(coldAlerts(days, noon, [plant('banana')], [area('bed')], limitOf).alerts).toEqual([]);
  });

  it('puts Danger nights first, then by date, and names the coldest low of each night', () => {
    const days = [night('2026-01-10', 35), night('2026-01-11', 25), night('2026-01-12', 30)];
    const { alerts } = coldAlerts(days, noon, [plant('banana'), plant('aloe')], [area('bed')], limitOf);
    expect(alerts.map(a => [a.date, a.level, a.lowF])).toEqual([
      ['2026-01-11', 'danger', 25],
      ['2026-01-12', 'danger', 30],
      ['2026-01-10', 'watch', 35],
    ]);
    // On the 12th (low 30) the banana (limit 32) is in Danger and the aloe (limit 28) is on Watch: both are listed.
    expect(alerts[1].byArea[0].plants.map(p => p.plant.id)).toEqual(['banana', 'aloe']);
    // On the 10th (low 35) only the banana is within the margin (32 + 4 = 36); the aloe (28 + 4 = 32) is not.
    expect(alerts[2].byArea[0].plants.map(p => p.plant.id)).toEqual(['banana']);
  });

  it('leaves out Dormant and removed Plants, and Plants in a Sheltered Area', () => {
    const days = [night('2026-01-10', 20)];
    const plants = [
      plant('banana', 'bed', { stage: 'dormant' }),
      plant('banana', 'bed', { id: 'b2', removedOn: '2026-01-01' }),
      plant('banana', 'roof', { id: 'b3' }),
    ];
    const { alerts, noLimit } = coldAlerts(days, noon, plants, [area('bed'), area('roof', { sheltered: true })], limitOf);
    expect(alerts).toEqual([]);
    expect(noLimit).toBe(0);
  });

  it("reads a Plant's container before its Area: a pot under cover is left out, a pot in a greenhouse is not", () => {
    const days = [night('2026-01-10', 20)];
    const plants = [
      plant('banana', 'bed', { id: 'covered', container: { sheltered: true } }),
      plant('banana', 'roof', { id: 'open', container: { sheltered: false } }),
      plant('banana', 'roof', { id: 'roofed' }),
    ];
    const { alerts } = coldAlerts(days, noon, plants, [area('bed'), area('roof', { sheltered: true })], limitOf);
    expect(alerts[0].byArea.flatMap(g => g.plants.map(p => p.plant.id))).toEqual(['open']);
  });

  it('counts a Plant with no limit, and never alerts for it', () => {
    const { alerts, noLimit } = coldAlerts([night('2026-01-10', 10)], noon, [plant('mystery'), plant('banana')], [area('bed')], limitOf);
    expect(noLimit).toBe(1);
    expect(alerts[0].byArea[0].plants.map(p => p.plant.id)).toEqual(['banana']);
  });

  it('groups Plants by Area', () => {
    const { alerts } = coldAlerts([night('2026-01-10', 20)], noon, [plant('banana', 'a'), plant('aloe', 'b'), plant('banana', 'a', { id: 'b2' })], [area('a'), area('b')], limitOf);
    expect(alerts[0].byArea.map(g => [g.area.id, g.plants.length])).toEqual([['a', 2], ['b', 1]]);
  });
});

describe('a night runs from 6 PM to 9 AM', () => {
  const reading = (time: string, tempF: number): Hour => ({ time, tempF });
  const low = (hours: Hour[], now: Date) => coldAlerts(hours, now, [plant('banana')], [area('bed')], limitOf).alerts.map(a => [a.date, a.lowF]);
  // The reported case: warm on the 10th's morning and day, cold before sunrise on the 11th.
  const preDawn = [reading('2026-01-10T06:00', 60), reading('2026-01-10T20:00', 50), reading('2026-01-11T05:00', 30), reading('2026-01-11T18:00', 55)];

  it('counts a low before sunrise as the night before', () => {
    expect(low(preDawn, at(12))).toEqual([['2026-01-10', 30]]);
  });

  it('is still tonight in the small hours', () => {
    const { tonight, alerts } = coldAlerts(preDawn, at(2, 11), [plant('banana')], [area('bed')], limitOf);
    expect(tonight).toBe('2026-01-10');
    expect(alerts.map(a => [a.date, a.lowF])).toEqual([['2026-01-10', 30]]);
  });

  it("does not show this morning's low in the evening", () => {
    const hours = [reading('2026-01-10T06:00', 30), reading('2026-01-10T21:00', 50), reading('2026-01-11T06:00', 48)];
    expect(low(hours, at(20))).toEqual([]);
  });

  it('drops hours of tonight that have passed, but not the hour in progress', () => {
    const hours = [reading('2026-01-10T19:00', 25), reading('2026-01-10T22:00', 31), reading('2026-01-11T03:00', 34)];
    expect(low(hours, at(22))).toEqual([['2026-01-10', 31]]);
    expect(low(hours, at(23))).toEqual([['2026-01-10', 34]]);
  });

  it('includes 9 AM and leaves out the daytime either side', () => {
    expect(low([reading('2026-01-11T09:00', 30)], noon)).toEqual([['2026-01-10', 30]]);
    expect(low([reading('2026-01-10T17:00', 30), reading('2026-01-11T10:00', 30)], noon)).toEqual([]);
  });

  it('moves on to the coming night at 9 AM', () => {
    expect(coldAlerts([], at(8), [], [], limitOf).tonight).toBe('2026-01-09');
    expect(coldAlerts([], at(9), [], [], limitOf).tonight).toBe('2026-01-10');
  });
});

describe('Got it', () => {
  it('hides that night at its level, but a drop from Watch into Danger brings it back', () => {
    dismissNight('2026-01-10', 'watch', today);
    const dismissed = loadDismissed();
    expect(isHidden({ date: '2026-01-10', level: 'watch' }, dismissed)).toBe(true);
    expect(isHidden({ date: '2026-01-10', level: 'danger' }, dismissed)).toBe(false);
    expect(isHidden({ date: '2026-01-11', level: 'watch' }, dismissed)).toBe(false);
  });
  it('a dismissed Danger stays hidden, and old nights are forgotten', () => {
    dismissNight('2026-01-01', 'danger', '2026-01-01');
    dismissNight('2026-01-10', 'danger', today);
    expect(Object.keys(loadDismissed())).toEqual(['2026-01-10']);
    expect(isHidden({ date: '2026-01-10', level: 'danger' }, loadDismissed())).toBe(true);
  });
});
