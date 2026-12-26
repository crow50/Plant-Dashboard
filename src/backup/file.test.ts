import { describe, it, expect } from 'vitest';
import { MIGRATIONS, type Migration } from '../db/migrations';
import { buildBackup, parseBackup } from './file';
import { bed, garden, gardenSnapshot, T0 } from '../db/fixtures';
import type { Supply } from '../db/records';

const meta = { exportedAt: '2026-03-05T08:00:00.000Z', deviceId: 'device-1' };

/** A valid backup as a plain object, for a test to break in one place. */
const backupObject = () => JSON.parse(buildBackup(gardenSnapshot, meta));

const rejection = (text: string, chain?: readonly Migration[]) => {
  const result = parseBackup(text, chain);
  if (result.ok) throw new Error('expected the file to be rejected');
  return result;
};

describe('writing a backup file', () => {
  it('is one minified JSON object with the marker, version, header and eight stores', () => {
    const text = buildBackup(gardenSnapshot, meta);

    expect(text).not.toContain('\n');
    expect(JSON.parse(text)).toEqual({
      format: 'plant-dashboard',
      schemaVersion: MIGRATIONS[MIGRATIONS.length - 1].version,
      exportedAt: meta.exportedAt,
      deviceId: 'device-1',
      compactedThrough: null,
      gardenId: 'garden-1',
      garden: [garden],
      area: [bed],
      plant: [],
      customPlantGuide: [],
      task: [],
      logEntry: [],
      supply: [],
      soilTest: [],
    });
  });

  it('reads back as the same records', () => {
    const result = parseBackup(buildBackup(gardenSnapshot, meta));

    expect(result).toEqual({
      ok: true,
      header: {
        exportedAt: meta.exportedAt,
        deviceId: 'device-1',
        compactedThrough: null,
        gardenId: 'garden-1',
      },
      snapshot: gardenSnapshot,
    });
  });
});

describe('reading a file that is not a usable backup', () => {
  it('rejects text that is not JSON', () => {
    expect(rejection('not json at all')).toMatchObject({ reason: 'not-a-backup' });
  });

  it('rejects a file with no format marker as one from the old version', () => {
    const old = JSON.stringify({ plants: [], settings: {} });

    expect(rejection(old)).toMatchObject({
      reason: 'old-version',
      message: expect.stringContaining('old version'),
    });
  });

  it('rejects a file whose marker names another app', () => {
    const other = { ...backupObject(), format: 'something-else' };

    expect(rejection(JSON.stringify(other))).toMatchObject({ reason: 'not-a-backup' });
  });

  it('refuses a newer schemaVersion before reading anything else', () => {
    const newer = { ...backupObject(), schemaVersion: 999, area: 'garbage' };

    expect(rejection(JSON.stringify(newer))).toMatchObject({ reason: 'update-required' });
  });
});

describe('reading an older schemaVersion', () => {
  const rename: Migration = {
    version: 2,
    data: s => ({ ...s, garden: s.garden.map(g => ({ ...g, name: 'Renamed' })) }),
  };

  it('migrates it through the chain before validating', () => {
    const old = { ...backupObject(), schemaVersion: 1 };

    const result = parseBackup(JSON.stringify(old), [...MIGRATIONS, rename]);

    expect(result).toMatchObject({ ok: true, snapshot: { garden: [{ name: 'Renamed' }] } });
  });

  it('validates what the migration produced, not what the file said', () => {
    const breaks: Migration = {
      version: 2,
      data: s => ({ ...s, garden: s.garden.map(g => ({ ...g, name: 7 as unknown as string })) }),
    };
    const old = { ...backupObject(), schemaVersion: 1 };

    expect(rejection(JSON.stringify(old), [...MIGRATIONS, breaks])).toMatchObject({
      reason: 'invalid',
      message: expect.stringContaining('garden'),
    });
  });
});

describe('validating every record', () => {
  const invalidMessage = (mutate: (file: ReturnType<typeof backupObject>) => void) => {
    const file = backupObject();
    mutate(file);
    const result = rejection(JSON.stringify(file));
    expect(result.reason).toBe('invalid');
    return result.message;
  };

  it('names the store and the first problem', () => {
    const message = invalidMessage(file => {
      file.area[0].kind = 'swamp';
    });

    expect(message).toMatch(/^area/);
    expect(message).toContain('kind');
  });

  it('rejects a store that is missing or not a list', () => {
    expect(invalidMessage(file => delete file.supply)).toMatch(/^supply/);
    expect(invalidMessage(file => (file.task = {}))).toMatch(/^task/);
  });

  it('rejects a record without an id or timestamps', () => {
    expect(invalidMessage(file => delete file.area[0].id)).toMatch(/^area/);
    expect(invalidMessage(file => (file.area[0].updatedAt = 'yesterday'))).toMatch(/^area/);
  });

  it('rejects two records in one store with the same id', () => {
    const message = invalidMessage(file => file.area.push({ ...file.area[0] }));

    expect(message).toMatch(/^area/);
    expect(message).toContain('same id');
  });

  it('checks Tasks and Log Entries field by field', () => {
    const task = {
      id: 't1', createdAt: T0, updatedAt: T0,
      plantId: 'p1', kind: 'water', dueDate: '2026-03-06', status: 'open', recurrence: { everyDays: 3 },
    };
    const entry = { id: 'l1', createdAt: T0, updatedAt: T0, date: '2026-03-06', kind: 'water', plantId: 'p1' };

    expect(parseBackup(JSON.stringify({ ...backupObject(), task: [task], logEntry: [entry] })).ok).toBe(true);
    expect(invalidMessage(file => (file.task = [{ ...task, dueDate: 'soon' }]))).toMatch(/^task/);
    expect(invalidMessage(file => (file.task = [{ ...task, recurrence: { everyDays: 0 } }]))).toMatch(/^task/);
    expect(invalidMessage(file => (file.logEntry = [{ ...entry, kind: 'dance' }]))).toMatch(/^logEntry/);
  });

  it("checks how a Task repeats, so a bad season or Stage cannot reach the scheduler", () => {
    const task = (recurrence: object) => ({
      id: 't1', createdAt: T0, updatedAt: T0,
      plantId: 'p1', kind: 'feed', dueDate: '2026-03-06', status: 'open', recurrence,
    });
    const sound = { everyDays: 14, window: { from: 3, to: 9 }, byStage: { fruiting: 7 }, pausedStages: ['dormant'] };

    expect(parseBackup(JSON.stringify({ ...backupObject(), task: [task(sound)] })).ok).toBe(true);
    for (const bad of [
      { window: { from: 0, to: 9 } },
      { window: 'spring' },
      { byStage: { fruiting: 'often' } },
      { pausedStages: 'dormant' },
      { pausedStages: ['asleep'] },
      { pausedStages: [] },
      // Paused and given an interval at once, which a Plant Guide is refused too.
      { pausedStages: ['fruiting'] },
    ]) {
      expect(invalidMessage(file => (file.task = [task({ ...sound, ...bad })]))).toMatch(/^task/);
    }
  });

  it('rejects Areas nested in a way the app does not allow', () => {
    const at = (id: string, parentAreaId?: string) => ({ ...bed, id, parentAreaId });
    for (const areas of [
      [at('a', 'a')],
      [at('a', 'b'), at('b', 'a')],
      [at('a'), at('b', 'a'), at('c', 'b')],
    ]) {
      expect(invalidMessage(file => (file.area = areas))).toMatch(/^area.*one level/);
    }
  });

  it('accepts an Area inside another, or inside one that is gone', () => {
    const areas = [bed, { ...bed, id: 'inside', parentAreaId: bed.id }, { ...bed, id: 'orphan', parentAreaId: 'gone' }];

    expect(parseBackup(JSON.stringify({ ...backupObject(), area: areas })).ok).toBe(true);
  });

  it('rejects a file whose Garden is not the one it names', () => {
    expect(invalidMessage(file => (file.gardenId = 'other'))).toMatch(/^garden/);
    expect(invalidMessage(file => (file.garden = []))).toMatch(/^garden/);
  });

  it('keeps fields a later version of a record adds, rather than dropping them', () => {
    const file = backupObject();
    file.area[0].futureField = { kept: true };

    const result = parseBackup(JSON.stringify(file));

    expect(result).toMatchObject({ ok: true, snapshot: { area: [{ futureField: { kept: true } }] } });
  });
});

describe('Supplies in a backup file', () => {
  const meal: Supply = {
    id: 'meal',
    createdAt: T0,
    updatedAt: T0,
    name: 'Feather meal',
    category: 'fertilizer',
    unit: 'lb',
    quantity: 3.75,
    density: 0.6,
    npk: { n: 12, p: 0, k: 0 },
    lowStockThreshold: 1,
    purchaseDate: '2026-02-01',
  };
  const withSupply = () =>
    JSON.parse(buildBackup({ ...gardenSnapshot, supply: [meal] }, meta));

  const rejected = (breakIt: (supply: Record<string, unknown>) => void) => {
    const file = withSupply();
    breakIt(file.supply[0]);
    return rejection(JSON.stringify(file)).message;
  };

  it('read back as the same records', () => {
    const result = parseBackup(JSON.stringify(withSupply()));

    expect(result.ok && result.snapshot.supply).toEqual([meal]);
  });

  it.each([
    ['name', (s: Record<string, unknown>) => delete s.name],
    ['category', (s: Record<string, unknown>) => (s.category = 'gadget')],
    ['unit', (s: Record<string, unknown>) => (s.unit = 'bags')],
    ['quantity', (s: Record<string, unknown>) => (s.quantity = -1)],
    ['density', (s: Record<string, unknown>) => (s.density = 0)],
    ['npk', (s: Record<string, unknown>) => (s.npk = '12-0-0')],
    ['lowStockThreshold', (s: Record<string, unknown>) => (s.lowStockThreshold = '1')],
  ])('are rejected over a bad %s', (field, breakIt) => {
    const message = rejected(breakIt);

    expect(message).toMatch(/^supply/);
    expect(message).toContain(field);
  });
});

describe('a backup made before containers moved to Plants (issue #203)', () => {
  it('still restores: the container Area becomes a place and its Plant takes the pot', () => {
    const file = backupObject();
    file.schemaVersion = 1;
    file.area = [{ ...bed, id: 'pots', name: 'Patio pots', kind: 'container', containerSize: '1 gallon', containerMaterial: 'fabric' }];
    file.plant = [{ id: 'aloe', createdAt: T0, updatedAt: T0, guideId: 'aloe-vera', areaId: 'pots', name: 'Aloe vera', stage: 'vegetative', addedOn: '2026-01-01' }];

    const result = parseBackup(JSON.stringify(file));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot.area[0]).toMatchObject({ name: 'Patio pots', kind: 'other' });
    expect(result.snapshot.area[0]).not.toHaveProperty('containerSize');
    expect(result.snapshot.plant[0]).toMatchObject({ container: { size: { amount: 1, unit: 'gallon' }, material: 'fabric' } });
  });

  it('a current file with a container Plant reads back whole, and a bad pH is refused', () => {
    const file = backupObject();
    file.plant = [{ id: 'aloe', createdAt: T0, updatedAt: T0, guideId: 'aloe-vera', areaId: bed.id, name: 'Aloe vera', stage: 'vegetative', addedOn: '2026-01-01', container: { size: { amount: 1, unit: 'gallon' }, material: 'fabric', note: 'was: bamboo', ph: 6.5, sheltered: true } }];
    const ok = parseBackup(JSON.stringify(file));
    expect(ok.ok && ok.snapshot.plant[0].container).toEqual({ size: { amount: 1, unit: 'gallon' }, material: 'fabric', note: 'was: bamboo', ph: 6.5, sheltered: true });

    file.plant[0].container.ph = 20;
    expect(rejection(JSON.stringify(file)).message).toContain('plant');
    file.plant[0].container.ph = 6.5;
    for (const bad of [{ amount: 1.5, unit: 'gallon' }, { amount: 5, unit: 'furlong' }, { amount: 0, unit: 'liter' }]) {
      file.plant[0].container.size = bad;
      expect(rejection(JSON.stringify(file)).message).toContain('plant');
    }
    file.plant[0].container.size = { amount: 1, unit: 'gallon' };
    file.plant[0].container.material = 'bamboo';
    expect(rejection(JSON.stringify(file)).message).toContain('plant');
  });
});

describe('the fungus layer and two seasonal windows in a backup (issues #211, #213)', () => {
  const T = '2026-03-01T00:00:00.000Z';
  const withPlant = (extra: Record<string, unknown>) => {
    const file = backupObject();
    file.plant = [{ id: 'lm', createdAt: T, updatedAt: T, guideId: 'lions-mane', areaId: bed.id, name: "Lion's mane", stage: 'vegetative', addedOn: '2026-01-01', ...extra }];
    return file;
  };

  it('keeps a Plant whose layer is fungus, and refuses a layer that is not on the list', () => {
    const ok = parseBackup(JSON.stringify(withPlant({ layer: 'fungus' })));
    expect(ok.ok && ok.snapshot.plant[0].layer).toBe('fungus');
    expect(rejection(JSON.stringify(withPlant({ layer: 'mushroom' }))).message).toContain('plant');
  });

  it('keeps a Task with one seasonal window or two, and refuses a list of one', () => {
    const task = (window: unknown) => {
      const file = withPlant({});
      file.task = [{ id: 't', createdAt: T, updatedAt: T, plantId: 'lm', kind: 'harvest', dueDate: '2026-03-08', status: 'open', recurrence: { everyDays: 7, window } }];
      return JSON.stringify(file);
    };
    expect(parseBackup(task({ from: 3, to: 5 })).ok).toBe(true);
    const two = parseBackup(task([{ from: 3, to: 5 }, { from: 10, to: 11 }]));
    expect(two.ok && two.snapshot.task[0].recurrence?.window).toEqual([{ from: 3, to: 5 }, { from: 10, to: 11 }]);
    expect(rejection(task([{ from: 3, to: 5 }])).message).toContain('task');
    expect(rejection(task([{ from: 3, to: 13 }, { from: 10, to: 11 }])).message).toContain('task');
  });
});
