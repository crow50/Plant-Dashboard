import { describe, it, expect } from 'vitest';
import type { Change, Supply } from './records';
import {
  planChangeStockUnit,
  planCreateSupply,
  planDeleteSupply,
  planRestock,
  planStocktake,
  planUpdateSupply,
} from './planners';

const ctx = { now: '2026-03-04T15:30:00.000Z', newId: () => 'new-id' };
const before = '2026-01-01T00:00:00.000Z';

/** The Supply a planner proposes to write. */
const putSupply = (changes: Change[]) => (changes[0] as { put: Supply }).put;

const meal: Supply = {
  id: 'meal',
  createdAt: before,
  updatedAt: before,
  name: 'Feather meal',
  category: 'fertilizer',
  unit: 'kg',
  quantity: 3.75,
  npk: { n: 12, p: 0, k: 0 },
  lowStockThreshold: 1,
};

describe('adding a Supply', () => {
  it('stores the amount as typed, to 3 decimals', () => {
    const changes = planCreateSupply(
      { name: ' Fish emulsion ', category: 'fertilizer', unit: 'fl oz', quantity: 31.99995 },
      ctx,
    );

    expect(changes).toEqual([
      {
        store: 'supply',
        put: {
          id: 'new-id',
          createdAt: ctx.now,
          updatedAt: ctx.now,
          name: 'Fish emulsion',
          category: 'fertilizer',
          unit: 'fl oz',
          quantity: 32,
        },
      },
    ]);
  });

  it('needs a name', () => {
    expect(() =>
      planCreateSupply({ name: ' ', category: 'other', unit: 'each', quantity: 1 }, ctx),
    ).toThrow('name');
  });

  it.each([1_000_001, 1e17])('refuses a quantity of %s, more than a Supply can hold', quantity => {
    expect(() => planCreateSupply({ name: 'Sack', category: 'fertilizer', unit: 'kg', quantity }, ctx)).toThrow('0 to 1,000,000');
  });
  it('takes the most it can hold, and refuses a restock past it', () => {
    const full = putSupply(planCreateSupply({ name: 'Sack', category: 'fertilizer', unit: 'kg', quantity: 1_000_000 }, ctx));
    expect(full.quantity).toBe(1_000_000);
    expect(() => planRestock([full], full.id, { amount: 1, unit: 'kg' }, ctx)).toThrow('0 to 1,000,000');
  });
  it.each([-1, NaN, Infinity])('refuses a quantity of %s', quantity => {
    expect(() =>
      planCreateSupply({ name: 'Mulch', category: 'soil', unit: 'L', quantity }, ctx),
    ).toThrow('0 to 1,000,000');
  });

  it('keeps no N-P-K on a tool', () => {
    const supply = putSupply(
      planCreateSupply(
        { name: 'Trowel', category: 'tool', unit: 'each', quantity: 1, npk: { n: 1, p: 1, k: 1 } },
        ctx,
      ),
    );

    expect(supply.npk).toBeUndefined();
  });
});

describe('editing a Supply', () => {
  it('leaves the stock and its unit alone, and clears what was emptied', () => {
    const supply = putSupply(
      planUpdateSupply([meal], 'meal', { name: 'Blood meal', category: 'amendment' }, ctx),
    );

    expect(supply).toEqual({
      id: 'meal',
      createdAt: before,
      updatedAt: ctx.now,
      name: 'Blood meal',
      category: 'amendment',
      unit: 'kg',
      quantity: 3.75,
    });
  });

  it('refuses a Supply that was deleted', () => {
    const gone = { ...meal, deletedAt: before };

    expect(() => planUpdateSupply([gone], 'meal', meal, ctx)).toThrow('does not exist');
  });
});

describe('restocking', () => {
  it('adds an amount given in another unit of the same group, and records when it was bought', () => {
    const supply = putSupply(
      planRestock([meal], 'meal', { amount: 2, unit: 'lb', boughtOn: '2026-03-01' }, ctx),
    );

    expect(supply).toMatchObject({ quantity: 4.657, unit: 'kg', purchaseDate: '2026-03-01' });
    expect(supply.updatedAt).toBe(ctx.now);
  });

  it('keeps the earlier bought date when none is given', () => {
    const dated = { ...meal, purchaseDate: '2025-05-05' };

    const supply = putSupply(planRestock([dated], 'meal', { amount: 1, unit: 'kg' }, ctx));

    expect(supply).toMatchObject({ quantity: 4.75, purchaseDate: '2025-05-05' });
  });

  it('refuses a unit from another group, even with a density', () => {
    const dense = { ...meal, density: 0.6 };

    expect(() => planRestock([dense], 'meal', { amount: 1, unit: 'cup' }, ctx)).toThrow(
      'same group',
    );
  });

  it.each([0, -2, NaN])('refuses to add %s', amount => {
    expect(() => planRestock([meal], 'meal', { amount, unit: 'kg' }, ctx)).toThrow('more than 0');
  });
});

describe('a stocktake', () => {
  it('sets the exact number', () => {
    expect(putSupply(planStocktake([meal], 'meal', 0, ctx)).quantity).toBe(0);
  });

  it('never goes below 0', () => {
    expect(() => planStocktake([meal], 'meal', -0.5, ctx)).toThrow('0 to 1,000,000');
  });
});

describe('changing the stock unit', () => {
  it('converts the stock and the threshold', () => {
    const supply = putSupply(
      planChangeStockUnit([meal], 'meal', { unit: 'lb', how: 'convert' }, ctx),
    );

    expect(supply).toMatchObject({ unit: 'lb', quantity: 8.267, lowStockThreshold: 2.205 });
  });

  it('keeps both numbers when the unit was picked wrongly', () => {
    const supply = putSupply(
      planChangeStockUnit([meal], 'meal', { unit: 'lb', how: 'wrong-unit' }, ctx),
    );

    expect(supply).toMatchObject({ unit: 'lb', quantity: 3.75, lowStockThreshold: 1 });
  });

  it('needs a density to convert between mass and volume', () => {
    expect(() =>
      planChangeStockUnit([meal], 'meal', { unit: 'L', how: 'convert' }, ctx),
    ).toThrow('what it weighs');
  });

  it('keeps the density it was given for the conversion', () => {
    const supply = putSupply(
      planChangeStockUnit([meal], 'meal', { unit: 'L', how: 'convert', density: 0.5 }, ctx),
    );

    expect(supply).toMatchObject({ unit: 'L', quantity: 7.5, lowStockThreshold: 2, density: 0.5 });
  });

  it('cannot convert to a count', () => {
    expect(() =>
      planChangeStockUnit([meal], 'meal', { unit: 'each', how: 'convert', density: 0.5 }, ctx),
    ).toThrow('cannot be converted');
  });
});

describe('deleting a Supply', () => {
  it('leaves a tombstone, so the deletion can sync', () => {
    expect(planDeleteSupply([meal], 'meal', ctx)).toEqual([
      { store: 'supply', put: { ...meal, updatedAt: ctx.now, deletedAt: ctx.now } },
    ]);
  });
});
