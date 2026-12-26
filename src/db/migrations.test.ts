import { describe, it, expect } from 'vitest';
import { MIGRATIONS, migrateSnapshot, UpdateRequiredError, type Migration, type Snapshot } from './migrations';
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

describe('version 2: containers move from the Area to the Plant (issue #203)', () => {
  const stamp = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' };
  const area = (id: string, over: Record<string, unknown> = {}) => ({ id, ...stamp, name: id, kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...over });
  const plant = (id: string, areaId: string, over: Record<string, unknown> = {}) => ({ id, ...stamp, guideId: 'basil', areaId, name: id, stage: 'vegetative', addedOn: '2026-01-01', ...over });
  const old = (areas: unknown[], plants: unknown[]) => ({ ...snapshot, area: areas, plant: plants }) as unknown as Snapshot;
  const run = (s: Snapshot) => migrateSnapshot(s, 1, MIGRATIONS);

  it('gives each Plant in a container Area its size and material, and makes the Area a plain place', () => {
    const migrated = run(
      old(
        [
          area('pots', { kind: 'container', containerSize: '1 gallon', containerMaterial: 'fabric', permacultureZone: 1, sheltered: true, soil: { ph: 6.5 } }),
          area('bed'),
        ],
        [plant('aloe', 'pots'), plant('gone', 'pots', { removedOn: '2026-02-01' }), plant('kale', 'bed')],
      ),
    );
    expect(migrated.area[0]).toEqual({ ...area('pots', { kind: 'other', permacultureZone: 1, sheltered: true, soil: { ph: 6.5 } }) });
    expect(migrated.area[1]).toEqual(area('bed'));
    expect(migrated.plant[0]).toMatchObject({ id: 'aloe', areaId: 'pots', container: { size: '1 gallon', material: 'fabric' } });
    expect(migrated.plant[1]).toMatchObject({ id: 'gone', container: { size: '1 gallon', material: 'fabric' } });
    expect(migrated.plant[2]).not.toHaveProperty('container');
  });

  it('marks a Plant as in a container even when the Area had no details', () => {
    const migrated = run(old([area('pots', { kind: 'container' })], [plant('aloe', 'pots')]));
    expect(migrated.plant[0]).toMatchObject({ container: {} });
    expect(migrated.area[0]).toMatchObject({ kind: 'other' });
  });

  it('keeps a container a Plant already has, and a snapshot with no container Area as it is', () => {
    const kept = run(old([area('pots', { kind: 'container', containerSize: '5 gal' })], [plant('aloe', 'pots', { container: { size: '2 gal' } })]));
    expect(kept.plant[0]).toMatchObject({ container: { size: '2 gal' } });
    const plain = old([area('bed')], [plant('kale', 'bed')]);
    expect(run(plain)).toBe(plain);
  });

  it('leaves a snapshot already at version 2 alone', () => {
    const current = old([area('pots', { kind: 'other' })], [plant('aloe', 'pots', { container: { size: '1 gallon' } })]);
    expect(migrateSnapshot(current, 2, MIGRATIONS)).toBe(current);
  });
});
