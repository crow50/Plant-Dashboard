import { describe, it, expect } from 'vitest';
import { migrateSnapshot, UpdateRequiredError, type Migration, type Snapshot } from './migrations';
import type { Garden } from './records';

const garden: Garden = {
  id: 'g',
  createdAt: '2026-03-04T15:30:00.000Z',
  updatedAt: '2026-03-04T15:30:00.000Z',
  name: 'Yard',
  hardinessZone: '9b',
};

const snapshot: Snapshot = {
  garden: [garden],
  area: [],
  plant: [],
  customPlantGuide: [],
  task: [],
  logEntry: [],
  supply: [],
  soilTest: [],
};

const suffix = (version: number): Migration => ({
  version,
  data: s => ({ ...s, garden: s.garden.map(g => ({ ...g, name: `${g.name} v${version}` })) }),
});

const chain = [{ version: 1 }, suffix(2), suffix(3)];

describe('migrating a snapshot', () => {
  it('applies every step after the version it was written at, in order', () => {
    expect(migrateSnapshot(snapshot, 1, chain).garden[0].name).toBe('Yard v2 v3');
    expect(migrateSnapshot(snapshot, 2, chain).garden[0].name).toBe('Yard v3');
  });

  it('leaves a current snapshot as it is', () => {
    expect(migrateSnapshot(snapshot, 3, chain)).toEqual(snapshot);
  });

  it('refuses a snapshot from a newer version', () => {
    expect(() => migrateSnapshot(snapshot, 4, chain)).toThrow(UpdateRequiredError);
  });
});
