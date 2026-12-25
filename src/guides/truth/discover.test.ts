import { describe, expect, it } from 'vitest';
import { discover, monthSet, regionFit, weightedMedian, type Claim, type Config, type FieldDef, type Input, type Source } from './discover';

const config: Config = {
  tiers: { top: 1.0, other: 0.8, weak: 0.3 },
  regionFit: { same: 1.0, neighbouring: 0.7, elsewhere: 0.4 },
  neighbours: { FL: ['GA'] },
  thresholds: { lowSupport: 0.6, numberTolerance: 0.05 },
  loop: { maxRounds: 20, confidenceK: 3, epsilon: 0.001 },
};
const src = (id: string, tier: string, state: string, over: Partial<Source> = {}): Source => ({ id, name: id, tier, region: { state }, accessed: '2026-12-18', ...over });
const field = (id: string, kind: FieldDef['kind'] = 'number', over: Partial<FieldDef> = {}): FieldDef => ({ id, kind, ...over });
const claim = (source: string, object: string, value: Claim['value']): Claim => ({ source, object, value });
const input = (over: Partial<Input>): Input => ({ objects: [], sources: [], claims: [], region: { state: 'FL' }, config, ...over });
const sources = [src('A', 'top', 'FL'), src('B', 'other', 'GA'), src('C', 'other', 'NC')];
const get = (r: ReturnType<typeof discover>, id: string) => r.objects.find(o => o.id === id)!;
const sourceOf = (r: ReturnType<typeof discover>, id: string) => r.sources.find(s => s.id === id)!;

describe('weightedMedian', () => {
  it('is the value at which half the weight is reached', () => {
    expect(weightedMedian([{ value: 10, weight: 1 }, { value: 20, weight: 0.32 }, { value: 10, weight: 0.56 }])).toBe(10);
    expect(weightedMedian([{ value: 5.2, weight: 0.56 }, { value: 5.5, weight: 1 }, { value: 6, weight: 0.32 }])).toBe(5.5);
  });
  it('averages the two middle values on an even split', () => {
    expect(weightedMedian([{ value: 1, weight: 1 }, { value: 3, weight: 1 }])).toBe(2);
  });
  it('one heavy source outweighs two light ones', () => {
    expect(weightedMedian([{ value: 5, weight: 3 }, { value: 1, weight: 1 }, { value: 2, weight: 1 }])).toBe(5);
  });
});

describe('priors', () => {
  it('a source starts at its tier times how well its region fits', () => {
    const r = discover(input({ objects: [field('x')], sources, claims: [claim('A', 'x', 1)] }));
    expect(sourceOf(r, 'A')).toMatchObject({ tier: 1, regionFit: 1, prior: 1 });
    expect(sourceOf(r, 'B')).toMatchObject({ tier: 0.8, regionFit: 0.7 });
    expect(sourceOf(r, 'B').prior).toBeCloseTo(0.56);
    expect(sourceOf(r, 'C').prior).toBeCloseTo(0.32);
  });
  it('region fit is same state, neighbouring state, then elsewhere', () => {
    expect(regionFit(src('s', 'top', 'FL'), { state: 'FL' }, config)).toBe(1);
    expect(regionFit(src('s', 'top', 'GA'), { state: 'FL' }, config)).toBe(0.7);
    expect(regionFit(src('s', 'top', 'MI'), { state: 'FL' }, config)).toBe(0.4);
  });
  it('a tier the config does not list is an error', () => {
    expect(() => discover(input({ sources: [src('A', 'mystery', 'FL')] }))).toThrow('mystery');
  });
  it('with no field two sources share, nobody is judged and every source keeps its prior', () => {
    const r = discover(input({ objects: [field('x'), field('y')], sources, claims: [claim('A', 'x', 1), claim('B', 'y', 2)] }));
    for (const s of r.sources) {
      expect(s.reliability).toBe(1);
      expect(s.weight).toBeCloseTo(s.prior);
    }
  });
});

describe('picking a value', () => {
  it('numbers: the weighted median, with the support of the sources that agree', () => {
    const r = discover(input({ objects: [field('x')], sources, claims: [claim('A', 'x', 10), claim('B', 'x', 10.2), claim('C', 'x', 20)] }));
    const x = get(r, 'x');
    expect(x.pick).toBe(10);
    // 10.2 is within 5 percent of 10, so B agrees; C does not.
    expect(x.voters.map(v => v.agrees)).toEqual([true, true, false]);
    expect(x.support).toBeGreaterThan(0.7);
    expect(x.spread).toBeCloseTo(10);
  });
  it('categories: the heaviest vote wins, not the most numerous', () => {
    const r = discover(input({ objects: [field('t', 'category')], sources, claims: [claim('A', 't', 'spring'), claim('B', 't', 'fall'), claim('C', 't', 'fall')] }));
    // A weighs 1.0; B and C together weigh 0.56 + 0.32 = 0.88.
    expect(get(r, 't').pick).toBe('spring');
  });
  it('month sets are compared whole, in any order', () => {
    const r = discover(input({ objects: [field('m', 'months')], sources, claims: [claim('A', 'm', [2, 12, 1]), claim('B', 'm', [1, 2, 12]), claim('C', 'm', [2, 3])] }));
    expect(get(r, 'm').pick).toEqual([1, 2, 12]);
    expect(get(r, 'm').voters.map(v => v.agrees)).toEqual([true, true, false]);
    expect(monthSet([3, 1, 3, 2])).toEqual([1, 2, 3]);
  });
  it('the weights, not the first source, decide a two-way split', () => {
    const two = [src('A', 'weak', 'MI'), src('B', 'top', 'FL')];
    const r = discover(input({ objects: [field('x', 'category')], sources: two, claims: [claim('A', 'x', 'a'), claim('B', 'x', 'b')] }));
    expect(get(r, 'x').pick).toBe('b');
  });
});

describe('learning who to trust', () => {
  // Five fields. D disagrees with A, B and C on every one; they agree with each other.
  const fields = ['f1', 'f2', 'f3', 'f4', 'f5'];
  const crowd = [...sources, src('D', 'other', 'FL')];
  const claims = fields.flatMap((f, i) => [claim('A', f, 10 + i), claim('B', f, 10 + i), claim('C', f, 10 + i), claim('D', f, 40 + i)]);
  const r = discover(input({ objects: fields.map(f => field(f)), sources: crowd, claims }));

  it('a source that keeps disagreeing with the rest loses weight against its own prior', () => {
    expect(sourceOf(r, 'D').reliability).toBeLessThan(0.5);
    expect(sourceOf(r, 'D').weight).toBeLessThan(sourceOf(r, 'D').prior);
    expect(sourceOf(r, 'A').reliability).toBeCloseTo(1, 1);
  });
  it('reliability stays between 0 and 1 and converges', () => {
    for (const s of r.sources) {
      expect(s.reliability).toBeGreaterThanOrEqual(0);
      expect(s.reliability).toBeLessThanOrEqual(1);
    }
    expect(r.converged).toBe(true);
    expect(r.rounds).toBeLessThanOrEqual(config.loop.maxRounds);
  });
  it('a source with few claims stays near its prior however far off it is', () => {
    const once = discover(input({ objects: [field('f1'), field('f2')], sources: crowd, claims: [claim('A', 'f1', 10), claim('B', 'f1', 10), claim('C', 'f1', 10), claim('D', 'f1', 40), claim('A', 'f2', 5), claim('B', 'f2', 5)] }));
    // D spoke to one counted field: its reliability falls, but less than after five.
    expect(sourceOf(once, 'D').reliability).toBeGreaterThan(sourceOf(r, 'D').reliability);
    expect(sourceOf(once, 'D').counted).toBe(1);
  });
  it('is the same every time', () => {
    expect(discover(input({ objects: fields.map(f => field(f)), sources: crowd, claims }))).toEqual(r);
  });
});

describe('copies', () => {
  it('a source that restates another counts as one vote where both speak', () => {
    const pair = [src('MG', 'top', 'FL'), src('GS', 'top', 'FL', { derivedFrom: 'MG' }), src('UGA', 'other', 'GA')];
    const r = discover(input({ objects: [field('x')], sources: pair, claims: [claim('MG', 'x', 4), claim('GS', 'x', 4), claim('UGA', 'x', 4.5)] }));
    const x = get(r, 'x');
    expect(x.voters.map(v => v.source)).toEqual(['MG', 'UGA']);
    expect(x.merged).toEqual([{ source: 'GS', into: 'MG' }]);
  });
  it('speaks for itself where the original is silent', () => {
    const pair = [src('MG', 'top', 'FL'), src('GS', 'top', 'FL', { derivedFrom: 'MG' })];
    const r = discover(input({ objects: [field('x'), field('y')], sources: pair, claims: [claim('MG', 'x', 1), claim('GS', 'x', 1), claim('GS', 'y', 2)] }));
    expect(get(r, 'y').voters.map(v => v.source)).toEqual(['GS']);
  });
  it('follows a chain of copies', () => {
    const chain = [src('A', 'top', 'FL'), src('B', 'top', 'FL', { derivedFrom: 'A' }), src('C', 'top', 'FL', { derivedFrom: 'B' })];
    const r = discover(input({ objects: [field('x')], sources: chain, claims: [claim('A', 'x', 1), claim('C', 'x', 1)] }));
    expect(get(r, 'x').voters.map(v => v.source)).toEqual(['A']);
  });
  it('refuses a copy of something that is not a source, and a source copied from itself', () => {
    expect(() => discover(input({ sources: [src('A', 'top', 'FL', { derivedFrom: 'Z' })] }))).toThrow('not a source');
    expect(() => discover(input({ sources: [src('A', 'top', 'FL', { derivedFrom: 'B' }), src('B', 'top', 'FL', { derivedFrom: 'A' })] }))).toThrow('itself');
  });
});

describe('flags', () => {
  it('no-source: nothing speaks to the field, so no value is picked', () => {
    const x = get(discover(input({ objects: [field('x', 'number', { guideValue: 14 })], sources })), 'x');
    expect(x.flags).toEqual(['no-source']);
    expect(x.pick).toBeUndefined();
  });
  it('single-source: one voice is not a check', () => {
    expect(get(discover(input({ objects: [field('x')], sources, claims: [claim('A', 'x', 1)] })), 'x').flags).toContain('single-source');
  });
  it('low-support: the sources that agree carry less than 0.6 of the weight', () => {
    const r = discover(input({ objects: [field('x')], sources, claims: [claim('A', 'x', 10), claim('B', 'x', 20), claim('C', 'x', 30)] }));
    expect(get(r, 'x').flags).toContain('low-support');
  });
  it('differs-from-guide: the guide holds something other than the pick', () => {
    const r = discover(input({ objects: [field('x', 'number', { guideValue: 14 })], sources, claims: [claim('A', 'x', 7), claim('B', 'x', 7)] }));
    expect(get(r, 'x').flags).toEqual(['differs-from-guide']);
    const same = discover(input({ objects: [field('x', 'number', { guideValue: 7 })], sources, claims: [claim('A', 'x', 7), claim('B', 'x', 7)] }));
    expect(get(same, 'x').flags).toEqual([]);
  });
  it('tied: two values with the same weight', () => {
    const twin = [src('A', 'top', 'FL'), src('B', 'top', 'FL')];
    const r = discover(input({ objects: [field('x', 'category')], sources: twin, claims: [claim('A', 'x', 'b'), claim('B', 'x', 'a')] }));
    expect(get(r, 'x').flags).toContain('tied');
    expect(get(r, 'x').pick).toBe('a');
  });
});

describe('the input', () => {
  it('is checked: unknown field or source, the wrong kind of value, a repeated claim', () => {
    const base = { objects: [field('x'), field('m', 'months'), field('c', 'category')], sources };
    expect(() => discover(input({ ...base, claims: [claim('A', 'nope', 1)] }))).toThrow('not a field');
    expect(() => discover(input({ ...base, claims: [claim('Z', 'x', 1)] }))).toThrow('not a source');
    expect(() => discover(input({ ...base, claims: [claim('A', 'x', 'ten')] }))).toThrow('number');
    expect(() => discover(input({ ...base, claims: [claim('A', 'm', [13])] }))).toThrow('months');
    expect(() => discover(input({ ...base, claims: [claim('A', 'c', ' ')] }))).toThrow('plain choice');
    expect(() => discover(input({ ...base, claims: [claim('A', 'x', 1), claim('A', 'x', 2)] }))).toThrow('two claims');
  });
  it('is not changed by a run', () => {
    const claims = [claim('A', 'm', [3, 1]), claim('B', 'm', [1, 3])];
    discover(input({ objects: [field('m', 'months')], sources, claims }));
    expect(claims[0].value).toEqual([3, 1]);
  });
});
