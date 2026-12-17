// Shared by the merge and backup tests: a small, valid Garden.
import type { Snapshot } from './migrations';
import type { Area, Garden } from './records';

export const T0 = '2026-03-04T15:30:00.000Z';

export const garden: Garden = {
  id: 'garden-1',
  createdAt: T0,
  updatedAt: T0,
  name: 'Back Forty',
  hardinessZone: '9b',
};

export const bed: Area = {
  id: 'area-1',
  createdAt: T0,
  updatedAt: T0,
  name: 'Raised bed 3',
  kind: 'bed',
  sheltered: false,
  heated: false,
  dismissedPairs: [],
};

export const emptySnapshot: Snapshot = {
  garden: [],
  area: [],
  plant: [],
  customPlantGuide: [],
  task: [],
  logEntry: [],
  supply: [],
  soilTest: [],
};

export const gardenSnapshot: Snapshot = { ...emptySnapshot, garden: [garden], area: [bed] };
