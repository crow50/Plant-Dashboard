import { describe, it, expect } from 'vitest';
import { planCreateGarden, planPurge, planUpdateGarden } from './planners';

const ctx = { now: '2026-03-04T15:30:00.000Z', newId: () => 'new-id' };

describe('creating a Garden', () => {
  it('puts one Garden stamped with an id and timestamps', () => {
    const changes = planCreateGarden([], { name: 'Back Forty', hardinessZone: '9b' }, ctx);

    expect(changes).toEqual([
      {
        store: 'garden',
        put: {
          id: 'new-id',
          createdAt: '2026-03-04T15:30:00.000Z',
          updatedAt: '2026-03-04T15:30:00.000Z',
          name: 'Back Forty',
          hardinessZone: '9b',
        },
      },
    ]);
  });
});

describe('the Garden a database already holds', () => {
  const existing = {
    id: 'first',
    createdAt: ctx.now,
    updatedAt: ctx.now,
    name: 'Back Forty',
    hardinessZone: '9b',
  };

  it('is the only one: creating another is refused', () => {
    expect(() => planCreateGarden([existing], { name: 'Second', hardinessZone: '8a' }, ctx)).toThrow(
      'This device already has a Garden',
    );
  });
});

describe('editing the Garden', () => {
  const existing = {
    id: 'first',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    name: 'My Garden',
    hardinessZone: '9a',
  };

  it('changes the name and zone, keeping its identity and stamping the change', () => {
    const changes = planUpdateGarden([existing], { name: 'Back Forty', hardinessZone: '9b' }, ctx);

    expect(changes).toEqual([
      {
        store: 'garden',
        put: {
          id: 'first',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-03-04T15:30:00.000Z',
          name: 'Back Forty',
          hardinessZone: '9b',
        },
      },
    ]);
  });
});

describe('purging tombstones', () => {
  // 2026-03-03T00:00:00Z is exactly 90 days before this.
  const now = '2026-06-01T00:00:00.000Z';

  const record = (id: string, deletedAt?: string) => ({
    id,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: deletedAt ?? '2026-01-01T00:00:00.000Z',
    ...(deletedAt && { deletedAt }),
  });

  it('drops tombstones more than 90 days old from any store', () => {
    const changes = planPurge(
      {
        plant: [
          record('live'),
          record('just-over', '2026-03-02T23:59:59.999Z'),
          record('exactly-90', '2026-03-03T00:00:00.000Z'),
          record('recent', '2026-05-30T00:00:00.000Z'),
        ],
        logEntry: [{ ...record('entry', '2026-02-01T00:00:00.000Z'), date: '2026-01-15' }],
      },
      { now, lastSyncAt: null },
    );

    expect(changes).toEqual([
      { store: 'plant', delete: 'just-over' },
      { store: 'logEntry', delete: 'entry' },
    ]);
  });

  it('keeps an old tombstone the last successful sync has not carried yet', () => {
    const changes = planPurge(
      {
        task: [
          record('synced', '2026-01-10T00:00:00.000Z'),
          record('unsynced', '2026-02-10T00:00:00.000Z'),
        ],
      },
      { now, lastSyncAt: '2026-02-01T00:00:00.000Z' },
    );

    expect(changes).toEqual([{ store: 'task', delete: 'synced' }]);
  });
});
