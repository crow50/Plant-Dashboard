import { describe, it, expect } from 'vitest';
import type { Snapshot } from '../db/migrations';
import type { Area, Change } from '../db/records';
import { bed, emptySnapshot, garden, gardenSnapshot, T0 } from '../db/fixtures';
import { countRecords, importChoices, importedCount } from './import';

const NOW = '2026-03-10T09:00:00.000Z';

const area = (id: string, overrides: Partial<Area> = {}): Area => ({ ...bed, id, ...overrides });
const snapshotOf = (parts: Partial<Snapshot>): Snapshot => ({ ...gardenSnapshot, ...parts });

describe('which choices an import offers', () => {
  const file = { gardenId: garden.id, exportedAt: '2026-03-05T08:00:00.000Z' };

  it('restores without asking when this device has no data', () => {
    expect(importChoices(emptySnapshot, file, NOW)).toEqual({ kind: 'restore' });
  });

  it('offers Merge and Replace for the same Garden, when the file is under 90 days old', () => {
    expect(importChoices(gardenSnapshot, file, NOW)).toEqual({ kind: 'same-garden', canMerge: true });
  });

  it('offers only Replace for the same Garden once the file is 90 days old, so old deletions cannot resurface', () => {
    const justUnder = { ...file, exportedAt: '2025-12-10T09:00:01.000Z' };
    const exactly = { ...file, exportedAt: '2025-12-10T09:00:00.000Z' };

    expect(importChoices(gardenSnapshot, justUnder, NOW)).toMatchObject({ canMerge: true });
    expect(importChoices(gardenSnapshot, exactly, NOW)).toMatchObject({ canMerge: false });
  });

  it('never merges a different Garden', () => {
    expect(importChoices(gardenSnapshot, { ...file, gardenId: 'other' }, NOW)).toEqual({
      kind: 'different-garden',
    });
  });

  it('counts tombstones as no data', () => {
    const erased = snapshotOf({ garden: [{ ...garden, deletedAt: T0 }], area: [] });

    expect(importChoices(erased, file, NOW)).toEqual({ kind: 'restore' });
  });
});

describe('previewing a file', () => {
  it('counts the live records in each store, leaving tombstones out', () => {
    const file = snapshotOf({
      area: [area('a'), area('b', { deletedAt: T0 })],
      logEntry: [{ id: 'l1', createdAt: T0, updatedAt: T0, date: '2026-03-04', kind: 'water' }],
    });

    expect(countRecords(file)).toEqual({
      garden: 1, area: 1, plant: 0, customPlantGuide: 0, task: 0, logEntry: 1, supply: 0, soilTest: 0,
    });
  });
});

describe('reporting what an import wrote', () => {
  it('counts the live records written, not tombstones or deletes', () => {
    const changes: Change[] = [
      { store: 'area', put: area('a') },
      { store: 'area', put: area('b', { deletedAt: T0 }) },
      { store: 'area', delete: 'c' },
    ];

    expect(importedCount(changes)).toBe(1);
  });
});
