import { describe, expect, it } from 'vitest';
import { everyText, plantingText, seasonText, spacingText, guideById, searchGuides, zoneFit } from './guides';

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

  it('uses the largest unit it comes to evenly (issue #189)', () => {
    expect(everyText(3)).toBe('every 3 days');
    expect(everyText(21)).toBe('every 3 weeks');
    expect(everyText(56)).toBe('every 8 weeks');
    expect(everyText(30)).toBe('every month');
    expect(everyText(60)).toBe('every 2 months');
    expect(everyText(90)).toBe('every 3 months');
    expect(everyText(120)).toBe('every 4 months');
    expect(everyText(180)).toBe('every 6 months');
    expect(everyText(210)).toBe('every 7 months');
    expect(everyText(730)).toBe('every 2 years');
    expect(everyText(1095)).toBe('every 3 years');
  });

  it('leaves an interval that is not a whole unit in days', () => {
    expect(everyText(45)).toBe('every 45 days');
    expect(everyText(100)).toBe('every 100 days');
    expect(everyText(400)).toBe('every 400 days');
    expect(everyText(59)).toBe('every 59 days');
  });
});

describe('spacingText', () => {
  it('reads inches below 3 feet and feet from there up', () => {
    expect(spacingText(8)).toBe('8 in');
    expect(spacingText(13)).toBe('13 in');
    expect(spacingText(30)).toBe('30 in');
    expect(spacingText(36)).toBe('3 ft');
    expect(spacingText(48)).toBe('4 ft');
    expect(spacingText(54)).toBe('4 ft 6 in');
    expect(spacingText(96)).toBe('8 ft');
    expect(spacingText(480)).toBe('40 ft');
    expect(spacingText(40.5)).toBe('3 ft 4.5 in');
  });
});

describe('wording the new guide fields (issues #212, #213)', () => {
  it('reads one window or two', () => {
    expect(seasonText(undefined)).toBe('');
    expect(seasonText({ from: 10, to: 3 })).toBe(' in Oct to Mar');
    expect(seasonText({ from: 5, to: 5 })).toBe(' in May');
    expect(seasonText([{ from: 3, to: 5 }, { from: 10, to: 11 }])).toBe(' in Mar to May and Oct to Nov');
  });

  it('reads a planting window, with its substrate when it has one', () => {
    const zones = { min: '8a', max: '9b' };
    expect(plantingText({ zones, method: 'inoculate', substrate: 'logs', months: { from: 12, to: 2 } })).toBe('Dec to Feb: inoculate logs');
    expect(plantingText({ zones, method: 'inoculate', substrate: 'wood-chips', months: { from: 10, to: 3 } })).toBe('Oct to Mar: inoculate wood chips');
    expect(plantingText({ zones, method: 'seed', months: { from: 3, to: 5 } })).toBe('Mar to May: sow seed');
  });

  it('finds the mushrooms by their layer', () => {
    const found = searchGuides('fungus').map(g => g.id);
    expect(found).toEqual(expect.arrayContaining(['shiitake', 'oyster-mushroom', 'lions-mane', 'wine-cap']));
    expect(searchGuides('fungus').every(g => g.layer === 'fungus')).toBe(true);
    expect(searchGuides('mushroom').length).toBeGreaterThanOrEqual(3);
  });
});
