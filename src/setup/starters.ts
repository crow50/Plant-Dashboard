// Starter Areas by scale (issue #56): a one-time seed, so the scale is not stored.
import { kindPreset } from '../areas/areas';
import type { NewArea } from '../db/planners';
import type { AreaKind } from '../db/records';

const area = (name: string, kind: AreaKind, permacultureZone: number): NewArea => ({
  name,
  kind,
  permacultureZone,
  ...kindPreset(kind),
});

const windowsill = area('Kitchen windowsill', 'indoorShelf', 0);
// A place with pots on it: the pots are the Plants' own (issue #203).
const pots = area('Patio pots', 'other', 1);
const herbs = area('Herb bed', 'bed', 1);
const beds = area('Raised beds', 'bed', 1);

/** Each larger scale carries the smaller ones, so the owner unticks rather than adds. */
export const SCALES = [
  { id: 'pots', title: 'A few pots or a windowsill', areas: [windowsill, pots] },
  {
    id: 'yard',
    title: 'Raised beds and a yard',
    areas: [windowsill, pots, herbs, beds, area('Fruit trees', 'orchard', 2)],
  },
  {
    id: 'homestead',
    title: 'Food forest or homestead',
    areas: [
      windowsill,
      pots,
      herbs,
      beds,
      area('Greenhouse', 'greenhouse', 2),
      area('Berry patch', 'bed', 2),
      area('Food forest', 'orchard', 3),
      area('Woodlot edge', 'orchard', 4),
    ],
  },
] as const;
