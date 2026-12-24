import { describe, expect, it } from 'vitest';
import { everyText, guideById, searchGuides, zoneFit } from './guides';

describe('guide lookup', () => {
  it('finds a built-in guide by id and by words in its name', () => {
    expect(guideById('blueberry')?.name).toMatch(/blueberry/i);
    expect(searchGuides('blue').map(g => g.id)).toContain('blueberry');
    expect(searchGuides('zzzz')).toEqual([]);
  });

  it('lists every guide for an empty search, by name', () => {
    const names = searchGuides('').map(g => g.name);
    expect(names.length).toBeGreaterThan(5);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});

describe('zoneFit', () => {
  const guide = { zones: { min: '9a', max: '10b' } } as never;
  it('says whether the Garden zone is in the guide range', () => {
    expect(zoneFit(guide, { hardinessZone: '9b' })).toBe('inside');
    expect(zoneFit(guide, { hardinessZone: '8b' })).toBe('outside');
    expect(zoneFit(guide, { hardinessZone: '' })).toBe('unknown');
    expect(zoneFit({} as never, { hardinessZone: '9b' })).toBe('unknown');
  });
});

describe('everyText', () => {
  it('words an interval', () => {
    expect(everyText(1)).toBe('every day');
    expect(everyText(14)).toBe('every 2 weeks');
    expect(everyText(365)).toBe('once a year');
    expect(everyText(10)).toBe('every 10 days');
  });
});
