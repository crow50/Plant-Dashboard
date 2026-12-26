import { describe, it, expect } from 'vitest';
import { MIGRATIONS, migrateSnapshot, readContainerMaterial, readContainerSize, UpdateRequiredError, type Migration, type Snapshot } from './migrations';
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
  // Version 2 alone: its result is still text, which version 3 then reads (tested below).
  const V2 = MIGRATIONS.filter(m => m.version <= 2);
  const run = (s: Snapshot) => migrateSnapshot(s, 1, V2);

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
    expect(migrateSnapshot(current, 2, V2)).toBe(current);
  });
});

describe('reading what was typed for a container (issue #206)', () => {
  it.each([
    ['5 gal', { amount: 5, unit: 'gallon' }],
    ['1 gallon', { amount: 1, unit: 'gallon' }],
    [' 3 Gal pot', { amount: 3, unit: 'gallon' }],
    ['20 liters', { amount: 20, unit: 'liter' }],
    ['10 L', { amount: 10, unit: 'liter' }],
    ['2 qt', { amount: 2, unit: 'quart' }],
    ['12 inch', { amount: 12, unit: 'inch' }],
    ['12 in', { amount: 12, unit: 'inch' }],
    ['10"', { amount: 10, unit: 'inch' }],
    ['30cm', { amount: 30, unit: 'cm' }],
  ])('reads %s as a size', (text, size) => expect(readContainerSize(text)).toEqual(size));

  it.each(['1.5 gallon', '5', 'big', '', '0 gallon', '5 furlongs', 'about 5 gal'])('leaves %j as words', text =>
    expect(readContainerSize(text)).toBeUndefined());

  it.each([
    ['fabric', 'fabric'],
    ['Fabric', 'fabric'],
    ['grow bag', 'fabric'],
    ['Terracotta', 'clay'],
    ['plastic', 'plastic'],
    ['nursery pot', 'plastic'],
    ['glazed ceramic', 'ceramic'],
    ['wooden barrel', 'wood'],
    ['galvanized steel', 'metal'],
    ['concrete', 'concrete'],
    ['other', 'other'],
  ])('reads %s as %s', (text, material) => expect(readContainerMaterial(text)).toBe(material));

  it('does not guess at a material it does not know', () => expect(readContainerMaterial('bamboo')).toBeUndefined());
});

describe('version 3: a container size is a number and a unit, its material a choice (issue #206)', () => {
  const stamp = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' };
  const plant = (id: string, container?: Record<string, unknown>) => ({ id, ...stamp, guideId: 'basil', areaId: 'a', name: id, stage: 'vegetative', addedOn: '2026-01-01', ...(container && { container }) });
  const at2 = (plants: unknown[]) => ({ ...snapshot, plant: plants }) as unknown as Snapshot;
  const run = (plants: unknown[]) => migrateSnapshot(at2(plants), 2, MIGRATIONS).plant.map(p => p.container);

  it('reads what it can and keeps the rest, as written, in a note', () => {
    expect(
      run([
        plant('a', { size: '5 gal', material: 'Terracotta' }),
        plant('b', { size: '1.5 gallon', material: 'bamboo' }),
        plant('c', { size: '12', material: 'fabric' }),
        plant('d', {}),
        plant('e', { size: '', material: '' }),
        plant('f', { size: '20 liters', sheltered: true, ph: 6.5, texture: 'Peat' }),
      ]),
    ).toEqual([
      { size: { amount: 5, unit: 'gallon' }, material: 'clay' },
      { note: '1.5 gallon; bamboo' },
      { material: 'fabric', note: '12' },
      {},
      {},
      { size: { amount: 20, unit: 'liter' }, sheltered: true, ph: 6.5, texture: 'Peat' },
    ]);
  });

  it('leaves Plants in the ground, and a snapshot with no container, as they are', () => {
    const none = at2([plant('kale')]);
    expect(migrateSnapshot(none, 2, MIGRATIONS)).toBe(none);
    expect(migrateSnapshot(at2([plant('kale'), plant('a', { size: '5 gal' })]), 2, MIGRATIONS).plant[0]).not.toHaveProperty('container');
  });

  it('runs after version 2 for a file from version 1', () => {
    const old = {
      ...snapshot,
      area: [{ id: 'pots', ...stamp, name: 'Pots', kind: 'container', sheltered: false, heated: false, dismissedPairs: [], containerSize: '2 gal', containerMaterial: 'terracotta' }],
      plant: [plant('aloe')].map(p => ({ ...p, areaId: 'pots' })),
    } as unknown as Snapshot;
    expect(migrateSnapshot(old, 1, MIGRATIONS).plant[0].container).toEqual({ size: { amount: 2, unit: 'gallon' }, material: 'clay' });
  });
});
