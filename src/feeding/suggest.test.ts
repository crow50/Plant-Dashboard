import { describe, expect, it } from 'vitest';
import type { LogEntry, Plant, Supply } from '../db/records';
import type { BuiltInGuide } from '../guides/schema';
import { fits, harvestsLately, hintText, isProducing, overMaxRate, pickSupply, sameFeed, suggestFeed, type Emphasis } from './suggest';

const stamp = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const today = '2026-03-10';
const plant = (over: Partial<Plant> = {}): Plant => ({ id: 'p1', ...stamp, guideId: 'g', areaId: 'a', name: 'Bluey', stage: 'vegetative', addedOn: '2026-01-01', ...over });
const supply = (id: string, npk: Supply['npk'], quantity = 5, over: Partial<Supply> = {}): Supply => ({ id, ...stamp, name: id, category: 'fertilizer', unit: 'lb', quantity, ...(npk && { npk }), ...over });
const entry = (over: Partial<LogEntry>): LogEntry => ({ id: Math.random().toString(), ...stamp, date: today, kind: 'feed', plantId: 'p1', ...over });
const guide = (over: Partial<BuiltInGuide> = {}): BuiltInGuide =>
  ({
    id: 'g', name: 'Blueberry', feederClass: 'moderate', maxRate: { amount: 3, unit: 'oz' },
    feedingPlan: { vegetative: { emphasis: 'nitrogen', amount: { min: 1, max: 3, unit: 'oz' }, note: 'A blueberry feed.' } },
    reviews: { core: null, feeding: { by: 'crow50', on: '2026-03-01', revision: 1 }, companions: null },
    ...over,
  }) as unknown as BuiltInGuide;

describe('fits (label values, percent by weight)', () => {
  const table: [string, Emphasis, boolean][] = [
    ['12-4-8', 'nitrogen', true],
    ['10-10-10', 'nitrogen', false],
    ['4-12-8', 'phosphorus', true],
    ['8-4-12', 'potassium', true],
    ['12-12-12', 'potassium', false],
    ['10-10-10', 'balanced', true],
    ['8-4-4', 'balanced', true],
    ['12-4-4', 'balanced', false],
    ['10-0-10', 'balanced', false],
    ['3-4-3', 'balanced', true],
    ['4-12-8', 'low-nitrogen', true],
    ['5-10-10', 'low-nitrogen', true],
    ['6-10-10', 'low-nitrogen', false],
    ['12-4-8', 'low-nitrogen', false],
  ];
  it.each(table)('%s as %s is %s', (label, emphasis, expected) => {
    const [n, p, k] = label.split('-').map(Number);
    expect(fits({ n, p, k }, emphasis)).toBe(expected);
  });
  it('a Supply with no label never fits', () => expect(fits(undefined, 'balanced')).toBe(false));
  it('can fit more than one emphasis', () => {
    const npk = { n: 6, p: 12, k: 12 };
    expect([fits(npk, 'phosphorus'), fits(npk, 'low-nitrogen'), fits(npk, 'balanced')]).toEqual([false, true, true]);
  });
});

describe('producing', () => {
  const harvests = (...dates: string[]) => dates.map(date => entry({ kind: 'harvest', date }));
  it('is three harvests in the last 30 days, counted not weighed', () => {
    expect(isProducing(harvests('2026-03-09', '2026-03-05', '2026-02-20'), 'p1', today)).toBe(true);
    expect(isProducing(harvests('2026-03-09', '2026-03-05'), 'p1', today)).toBe(false);
    expect(harvestsLately(harvests('2026-03-09', '2026-02-08', '2026-02-07'), 'p1', today)).toBe(1);
  });
  it('ignores other Plants, other kinds and deleted entries', () => {
    const others = [entry({ kind: 'harvest', plantId: 'x' }), entry({ kind: 'feed' }), entry({ kind: 'harvest', deletedAt: '2026-03-09T00:00:00Z' })];
    expect(harvestsLately(others, 'p1', today)).toBe(0);
  });
});

describe('pickSupply', () => {
  const a = supply('a', { n: 12, p: 4, k: 8 }, 2);
  const b = supply('b', { n: 12, p: 4, k: 8 }, 9);
  const c = supply('c', { n: 10, p: 2, k: 2 }, 1);
  it('prefers the one last used on this Plant, then the latest used by any Plant, then the most stock', () => {
    expect(pickSupply([a, b, c], 'p1', [entry({ supplyId: 'a', date: '2026-03-01' }), entry({ supplyId: 'c', plantId: 'x', date: '2026-03-08' })])?.id).toBe('a');
    expect(pickSupply([a, b, c], 'p1', [entry({ supplyId: 'c', plantId: 'x', date: '2026-03-08' }), entry({ supplyId: 'a', plantId: 'x', date: '2026-03-01' })])?.id).toBe('c');
    expect(pickSupply([a, b, c], 'p1', [])?.id).toBe('b');
    expect(pickSupply([], 'p1', [])).toBeNull();
  });
  it('skips a last-used Supply that is not a candidate', () => {
    expect(pickSupply([a, b], 'p1', [entry({ supplyId: 'gone' })])?.id).toBe('b');
  });
});

describe('suggestFeed', () => {
  const shed = [supply('feed', { n: 12, p: 4, k: 8 }), supply('bloom', { n: 4, p: 12, k: 8 })];
  const facts = (over: Record<string, unknown> = {}) => ({ plant: plant(), guide: guide(), supplies: shed, entries: [] as LogEntry[], today, ...over });

  it('suggests the emphasis, a fitting Supply and the bottom of the amount range', () => {
    const s = suggestFeed(facts())!;
    expect(s).toMatchObject({ emphasis: 'nitrogen', supply: { id: 'feed' }, amount: { amount: 1, unit: 'oz' }, reviewed: true, note: 'A blueberry feed.' });
    expect(s.reason).toBeUndefined();
  });

  it('nothing for a Stage the plan does not cover, and nothing from a guide with no plan', () => {
    expect(suggestFeed(facts({ plant: plant({ stage: 'dormant' }) }))).toBeNull();
    expect(suggestFeed(facts({ guide: guide({ feedingPlan: undefined }) }))).toBeNull();
  });

  it('a producing moderate or heavy feeder gets the top of the range, with the reason; a light one does not', () => {
    const entries = ['2026-03-09', '2026-03-05', '2026-03-01'].map(date => entry({ kind: 'harvest', date }));
    const s = suggestFeed(facts({ entries }))!;
    expect(s.amount).toEqual({ amount: 3, unit: 'oz' });
    expect(s.reason).toBe('Picked 3 times in 30 days, so top of range');
    expect(suggestFeed(facts({ entries, guide: guide({ feederClass: 'light' }) }))!.amount).toEqual({ amount: 1, unit: 'oz' });
  });

  it('clamps to the maximum rate and says so, never going above it', () => {
    const big = guide({ feedingPlan: { vegetative: { emphasis: 'nitrogen', amount: { min: 5, max: 5, unit: 'oz' } } } as never });
    const s = suggestFeed(facts({ guide: big }))!;
    expect(s.amount).toEqual({ amount: 3, unit: 'oz' });
    expect(s.clamped).toBe(true);
  });

  it('shows no amount until the feeding section has been reviewed, but still the emphasis and Supply', () => {
    const unreviewed = guide({ reviews: { core: null, feeding: null, companions: null } });
    const s = suggestFeed(facts({ guide: unreviewed }))!;
    expect(s.amount).toBeUndefined();
    expect(s).toMatchObject({ reviewed: false, supply: { id: 'feed' } });
  });

  it('with no fitting Supply, names the emphasis only; with one at 0, names it for restock and draws nothing', () => {
    expect(suggestFeed(facts({ supplies: [supply('bloom', { n: 4, p: 12, k: 8 })] }))).toMatchObject({ supply: null, restock: null });
    const empty = suggestFeed(facts({ supplies: [supply('feed', { n: 12, p: 4, k: 8 }, 0)] }))!;
    expect(empty.supply).toBeNull();
    expect(empty.restock?.id).toBe('feed');
  });

  it('the hint reads as a sentence in each case: a colon after "Suggested" when nothing stocked fits', () => {
    const unreviewed = guide({ reviews: { core: null, feeding: null, companions: null } });
    const none = suggestFeed(facts({ guide: unreviewed, supplies: [] }))!;
    expect(hintText(none)).toBe('Suggested: a nitrogen-led feed.');
    expect(hintText(suggestFeed(facts())!)).toBe('Suggested a nitrogen-led feed: feed, 1 oz.');
    const empty = suggestFeed(facts({ supplies: [supply('feed', { n: 12, p: 4, k: 8 }, 0)] }))!;
    expect(hintText(empty)).toMatch(/^Suggested a nitrogen-led feed: feed fits but needs restock/);
  });

  it('only fertilizer-category Supplies are matched', () => {
    expect(suggestFeed(facts({ supplies: [supply('feed', { n: 12, p: 4, k: 8 }, 5, { category: 'soil' })] }))!.supply).toBeNull();
  });
});

describe('overMaxRate and sameFeed', () => {
  it('warns above the maximum, converting units, and not at or below it', () => {
    expect(overMaxRate(guide(), 4, 'oz')).toBe(true);
    expect(overMaxRate(guide(), 3, 'oz')).toBe(false);
    expect(overMaxRate(guide(), 0.25, 'lb')).toBe(true);
    expect(overMaxRate(guide({ maxRate: undefined }), 100, 'oz')).toBe(false);
    expect(overMaxRate(guide(), 1, 'cup')).toBe(false);
  });
  it('compares Supply, amount and unit', () => {
    const a = suggestFeed({ plant: plant(), guide: guide(), supplies: [supply('feed', { n: 12, p: 4, k: 8 })], entries: [], today });
    const b = suggestFeed({ plant: plant({ id: 'p2' }), guide: guide(), supplies: [supply('feed', { n: 12, p: 4, k: 8 })], entries: [], today });
    expect(sameFeed(a, b)).toBe(true);
    expect(sameFeed(a, null)).toBe(false);
  });
});
