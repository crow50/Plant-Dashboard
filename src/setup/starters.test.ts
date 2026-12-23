import { describe, expect, it } from 'vitest';
import { AREA_KINDS } from '../db/records';
import { SCALES } from './starters';

describe('starter Areas', () => {
  it('are of known kinds, each with a Permaculture Zone', () => {
    for (const { areas } of SCALES) {
      for (const area of areas) {
        expect(AREA_KINDS).toContain(area.kind);
        expect([0, 1, 2, 3, 4, 5]).toContain(area.permacultureZone);
      }
    }
  });

  it('are the lists decided in issue #56', () => {
    const [windowsill, pots] = ['Kitchen windowsill', 'Patio pots'];
    expect(SCALES.map(scale => scale.areas.map(area => area.name))).toEqual([
      [windowsill, pots],
      [windowsill, pots, 'Herb bed', 'Raised beds', 'Fruit trees'],
      [windowsill, pots, 'Herb bed', 'Raised beds', 'Greenhouse', 'Berry patch', 'Food forest', 'Woodlot edge'],
    ]);
  });
});
