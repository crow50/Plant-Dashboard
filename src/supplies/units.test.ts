import { describe, expect, it } from 'vitest';
import {
  convert,
  densityFrom,
  formatAmount,
  formatNpk,
  needsDensity,
  parseNpk,
  round3,
  unitGroup,
} from './units';

describe('converting an amount', () => {
  it.each([
    [2, 'kg', 'g', 2000],
    [1, 'lb', 'oz', 16],
    [1, 'oz', 'g', 28.349523],
    [1, 'L', 'mL', 1000],
    [1, 'gal', 'qt', 4],
    [1, 'qt', 'cup', 4],
    [1, 'cup', 'fl oz', 8],
    [1, 'fl oz', 'tbsp', 2],
    [1, 'tbsp', 'tsp', 3],
    [1, 'tsp', 'mL', 4.928922],
  ] as const)('%s %s is %s %s', (amount, from, to, expected) => {
    expect(convert(amount, from, to)).toBeCloseTo(expected, 5);
  });

  it('leaves a count as it is', () => {
    expect(convert(3, 'each', 'each')).toBe(3);
  });

  it.each([
    ['lb', 'cup'],
    ['mL', 'g'],
    ['each', 'kg'],
    ['gal', 'each'],
  ] as const)('gives nothing from %s to %s without a density', (from, to) => {
    expect(convert(1, from, to)).toBeNull();
  });

  it('puts every unit in one of three groups', () => {
    expect((['lb', 'fl oz', 'each'] as const).map(unitGroup)).toEqual(['mass', 'volume', 'count']);
  });
});

describe('a density, entered as "1 cup weighs 120 g"', () => {
  const flour = densityFrom('cup', 120, 'g');

  it('is kept in grams per mL', () => {
    expect(flour).toBeCloseTo(0.5072104, 6);
  });

  it('converts volume to mass and back', () => {
    expect(convert(2, 'cup', 'g', flour)).toBeCloseTo(240, 6);
    expect(convert(240, 'g', 'cup', flour)).toBeCloseTo(2, 6);
    // 2 tbsp of the same is 15 g.
    expect(convert(2, 'tbsp', 'oz', flour)).toBeCloseTo(15 / 28.349523125, 6);
  });

  it('never reaches a count', () => {
    expect(convert(1, 'cup', 'each', flour)).toBeNull();
  });

  it('is needed between mass and volume only', () => {
    expect(needsDensity('lb', 'cup')).toBe(true);
    expect(needsDensity('gal', 'kg')).toBe(true);
    expect(needsDensity('lb', 'kg')).toBe(false);
    expect(needsDensity('each', 'kg')).toBe(false);
  });
});

describe('amounts', () => {
  it('are kept to 3 decimals', () => {
    expect(round3(0.90718474)).toBe(0.907);
    expect(round3(1.0005)).toBe(1.001);
  });

  it.each([
    [40, '40'],
    [3.75, '3.75'],
    [0.907, '0.91'],
    [1200, '1200'],
    [0, '0'],
    // Something is left, so it must not read as none.
    [0.004, '<0.01'],
  ])('show %s as %s', (amount, shown) => {
    expect(formatAmount(amount)).toBe(shown);
  });
});

describe('an N-P-K label', () => {
  it.each([
    ['10-10-10', { n: 10, p: 10, k: 10 }],
    [' 12 - 4 - 8 ', { n: 12, p: 4, k: 8 }],
    ['0.5-0-0.2', { n: 0.5, p: 0, k: 0.2 }],
  ])('reads "%s"', (typed, npk) => {
    expect(parseNpk(typed)).toEqual(npk);
  });

  it.each(['', '10-10', '10-10-10-10', 'a-b-c', '10--10', '10-10-101', '1.2.3-1-1'])(
    'does not read "%s"',
    typed => {
      expect(parseNpk(typed)).toBeNull();
    },
  );

  it('writes it back the way it is typed', () => {
    expect(formatNpk({ n: 12, p: 4, k: 8 })).toBe('12-4-8');
  });
});
