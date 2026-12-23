// The fixed Garden every screenshot run restores, so two runs show the same thing.
// Ids and timestamps are written out, never generated. Plants are still bare stubs in the app
// (issue #41), so there are none here; add them when the app has them.
import { Buffer } from 'node:buffer';

/** The app's clock during a run (Monday, mid-morning in New York). */
export const NOW = '2026-06-15T14:00:00.000Z';
const T0 = '2026-03-04T15:30:00.000Z';

const stored = (id: string) => ({ id, createdAt: T0, updatedAt: T0 });
const area = (id: string, name: string, kind: string, extra: object = {}) => ({
  ...stored(id),
  name,
  kind,
  sheltered: false,
  heated: false,
  dismissedPairs: [],
  ...extra,
});
const supply = (id: string, name: string, category: string, unit: string, quantity: number, extra: object = {}) => ({
  ...stored(id),
  name,
  category,
  unit,
  quantity,
  ...extra,
});

export const IDS = {
  garden: 'garden-back-forty',
  raisedBeds: 'area-raised-beds',
  lowSupply: 'supply-neem-oil',
} as const;

const snapshot = {
  garden: [
    {
      ...stored(IDS.garden),
      name: 'Back Forty',
      hardinessZone: '9a',
      zipCode: '32601',
      lat: 29.653195,
      lon: -82.3244,
      locationSource: 'zip',
    },
  ],
  area: [
    area('area-windowsill', 'Kitchen windowsill', 'indoorShelf', { sheltered: true, heated: true, permacultureZone: 0 }),
    area('area-herb-bed', 'Herb bed', 'bed', { permacultureZone: 1, soil: { ph: 6.5, texture: 'loam' } }),
    area(IDS.raisedBeds, 'Raised beds', 'bed', { permacultureZone: 2 }),
    area('area-bed-1', 'Bed 1', 'bed', { parentAreaId: IDS.raisedBeds, soil: { ph: 6.8, texture: 'sandy loam' } }),
    area('area-patio-pots', 'Patio pots', 'container', {
      permacultureZone: 1,
      containerSize: '5 gal',
      containerMaterial: 'terracotta',
    }),
    area('area-greenhouse', 'Greenhouse', 'greenhouse', { sheltered: true, permacultureZone: 2 }),
  ],
  plant: [],
  customPlantGuide: [],
  task: [],
  logEntry: [],
  supply: [
    supply('supply-fish-emulsion', 'Fish emulsion', 'fertilizer', 'qt', 2, {
      npk: { n: 5, p: 1, k: 1 },
      lowStockThreshold: 1,
      purchaseDate: '2026-04-10',
    }),
    supply('supply-compost', 'Compost', 'amendment', 'gal', 12, { purchaseDate: '2026-03-20' }),
    supply(IDS.lowSupply, 'Neem oil', 'pesticide', 'fl oz', 3, { lowStockThreshold: 8, expiryDate: '2027-01-31' }),
    supply('supply-seed-mix', 'Seed starting mix', 'soil', 'qt', 6, { expiryDate: '2026-05-01' }),
    supply('supply-shears', 'Pruning shears', 'tool', 'each', 1),
  ],
  soilTest: [],
};

/** The backup file the app restores from. One minified JSON object, as the app writes it. */
export const backupFile = () =>
  Buffer.from(
    JSON.stringify({
      format: 'plant-dashboard',
      schemaVersion: 1,
      exportedAt: T0,
      deviceId: 'screenshots',
      compactedThrough: null,
      gardenId: IDS.garden,
      ...snapshot,
    }),
  );
