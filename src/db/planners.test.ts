import { describe, it, expect } from 'vitest';
import type { Area, Change, Plant, SoilTest } from './records';
import { planCreateArea, planCreateGarden, planDeleteArea, planPurge, planSetPairHidden, planUpdateArea, planUpdateGarden } from './planners';

const ctx = { now: '2026-03-04T15:30:00.000Z', newId: () => 'new-id' };

/** The Area a planner proposes to write. */
const putArea = (changes: Change[]) => (changes[0] as { put: Area }).put;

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

  const task = {
    plantId: 'p',
    kind: 'water' as const,
    dueDate: '2026-01-01',
    status: 'open' as const,
    recurrence: null,
  };
  const record = (id: string, deletedAt?: string) => ({
    id,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: deletedAt ?? '2026-01-01T00:00:00.000Z',
    ...(deletedAt && { deletedAt }),
  });

  it('drops tombstones more than 90 days old from any store', () => {
    const changes = planPurge(
      {
        plant: ([
          record('live'),
          record('just-over', '2026-03-02T23:59:59.999Z'),
          record('exactly-90', '2026-03-03T00:00:00.000Z'),
          record('recent', '2026-05-30T00:00:00.000Z'),
        ] as unknown[]) as Plant[],
        logEntry: [{ ...record('entry', '2026-02-01T00:00:00.000Z'), date: '2026-01-15', kind: 'water' as const }],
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
          { ...task, ...record('synced', '2026-01-10T00:00:00.000Z') },
          { ...task, ...record('unsynced', '2026-02-10T00:00:00.000Z') },
        ],
      },
      { now, lastSyncAt: '2026-02-01T00:00:00.000Z' },
    );

    expect(changes).toEqual([{ store: 'task', delete: 'synced' }]);
  });
});

describe('creating an Area', () => {
  const bed = { name: 'Raised beds', kind: 'bed', sheltered: false, heated: false } as const;

  it('puts one Area stamped with an id and timestamps, with no dismissed pairs yet', () => {
    const changes = planCreateArea([], { ...bed, permacultureZone: 1 }, ctx);

    expect(changes).toEqual([
      {
        store: 'area',
        put: {
          id: 'new-id',
          createdAt: '2026-03-04T15:30:00.000Z',
          updatedAt: '2026-03-04T15:30:00.000Z',
          name: 'Raised beds',
          kind: 'bed',
          permacultureZone: 1,
          sheltered: false,
    heated: false,
          dismissedPairs: [],
        },
      },
    ]);
  });

  it('keeps covered and heated apart: an unheated greenhouse is Sheltered but not Heated', () => {
    const greenhouse = { name: 'Greenhouse', kind: 'greenhouse', sheltered: true, heated: false } as const;

    expect(putArea(planCreateArea([], greenhouse, ctx))).toMatchObject({
      sheltered: true,
      heated: false,
    });
  });

  it('trims the name and refuses a blank one', () => {
    const put = putArea(planCreateArea([], { ...bed, name: '  Herb bed ' }, ctx));
    expect(put.name).toBe('Herb bed');
    expect(() => planCreateArea([], { ...bed, name: '   ' }, ctx)).toThrow('An Area needs a name');
  });

  it('refuses a kind that is not on the list', () => {
    expect(() => planCreateArea([], { ...bed, kind: 'meadow' as 'bed' }, ctx)).toThrow(
      'That is not a kind of Area',
    );
  });

  it.each([-1, 6, 1.5])('refuses Permaculture Zone %s: it is a whole number from 0 to 5', zone => {
    expect(() => planCreateArea([], { ...bed, permacultureZone: zone }, ctx)).toThrow(
      'Permaculture Zone is a whole number from 0 to 5',
    );
  });

  it('accepts Zone 0 and leaves the Zone out when none is given', () => {
    expect(putArea(planCreateArea([], { ...bed, permacultureZone: 0 }, ctx)).permacultureZone).toBe(0);
    expect(putArea(planCreateArea([], bed, ctx))).not.toHaveProperty('permacultureZone');
  });

  it('has no container fields: a pot belongs to a Plant, not an Area (issue #203)', () => {
    const stray = { ...bed, containerSize: '5 gal', containerMaterial: 'terracotta' } as typeof bed;
    const made = putArea(planCreateArea([], stray, ctx));
    expect(made).not.toHaveProperty('containerSize');
    expect(made).not.toHaveProperty('containerMaterial');
    expect(() => planCreateArea([], { ...bed, kind: 'container' as never }, ctx)).toThrow('kind of Area');
  });
});

describe('nesting Areas', () => {
  const area = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    name: id,
    kind: 'bed' as const,
    sheltered: false,
    heated: false,
    dismissedPairs: [],
    ...extra,
  });
  const input = (parentAreaId: string) => ({
    name: 'Tomato guild',
    kind: 'guild' as const,
    sheltered: false,
    heated: false,
    parentAreaId,
  });

  it('puts an Area inside another', () => {
    const put = putArea(planCreateArea([area('orchard')], input('orchard'), ctx));
    expect(put.parentAreaId).toBe('orchard');
  });

  it('refuses a parent that does not exist or was deleted', () => {
    expect(() => planCreateArea([], input('missing'), ctx)).toThrow('That parent Area does not exist');
    expect(() =>
      planCreateArea([area('gone', { deletedAt: ctx.now })], input('gone'), ctx),
    ).toThrow('That parent Area does not exist');
  });

  it('refuses a second level: the parent must not have a parent itself', () => {
    const areas = [area('orchard'), area('guild', { parentAreaId: 'orchard' })];
    expect(() => planCreateArea(areas, input('guild'), ctx)).toThrow(
      'Areas nest only one level deep',
    );
  });
});

describe('editing an Area', () => {
  const existing = {
    id: 'bed-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    name: 'Raised beds',
    kind: 'bed' as const,
    permacultureZone: 1,
    sheltered: false,
    heated: false,
    dismissedPairs: ['a+b'],
  };
  const edit = { name: 'Back beds', kind: 'bed' as const, sheltered: false, heated: false };

  it('changes what the owner set, keeping identity and dismissed pairs and stamping the change', () => {
    const changes = planUpdateArea([existing], 'bed-1', edit, ctx);

    expect(changes[0]).toEqual({
      store: 'area',
      put: {
        id: 'bed-1',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-03-04T15:30:00.000Z',
        name: 'Back beds',
        kind: 'bed',
        sheltered: false,
    heated: false,
        dismissedPairs: ['a+b'],
      },
    });
  });

  it('refuses an Area that is not there', () => {
    expect(() => planUpdateArea([existing], 'nope', edit, ctx)).toThrow('That Area does not exist');
  });

  it('refuses to nest an Area under itself or under its own child', () => {
    const child = { ...existing, id: 'child', parentAreaId: 'bed-1' };
    expect(() => planUpdateArea([existing], 'bed-1', { ...edit, parentAreaId: 'bed-1' }, ctx)).toThrow(
      'An Area cannot be inside itself',
    );
    expect(() =>
      planUpdateArea([existing, child], 'bed-1', { ...edit, parentAreaId: 'child' }, ctx),
    ).toThrow('Areas nest only one level deep');
  });

  it('refuses to move an Area that holds others under a parent', () => {
    const child = { ...existing, id: 'child', parentAreaId: 'bed-1' };
    const other = { ...existing, id: 'other' };
    expect(() =>
      planUpdateArea([existing, child, other], 'bed-1', { ...edit, parentAreaId: 'other' }, ctx),
    ).toThrow('Areas nest only one level deep');
  });
});

describe("the Garden's location", () => {
  const place = { zipCode: '32601', lat: 29.65, lon: -82.32, locationSource: 'zip' as const };
  const existing = {
    id: 'first',
    createdAt: ctx.now,
    updatedAt: ctx.now,
    name: 'Back Forty',
    hardinessZone: '9a',
    ...place,
  };

  it('is stored with a new Garden', () => {
    const [change] = planCreateGarden([], { name: 'Back Forty', hardinessZone: '9a', ...place }, ctx);
    expect((change as { put: object }).put).toMatchObject(place);
  });

  it('is replaced whole on edit, so a ZIP does not outlive its coordinates', () => {
    const [change] = planUpdateGarden(
      [existing],
      { name: 'Back Forty', hardinessZone: '9b', lat: 30, lon: -81, locationSource: 'device' },
      ctx,
    );
    expect((change as { put: object }).put).not.toHaveProperty('zipCode');
    expect((change as { put: object }).put).toMatchObject({ lat: 30, locationSource: 'device' });
  });
});

describe('deleting an Area (issue #181)', () => {
  const stamp = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
  const area = (id: string, over: Partial<Area> = {}): Area => ({ id, ...stamp, name: id, kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...over });
  const plant = (over: Partial<Plant> = {}): Plant => ({ id: 'p1', ...stamp, guideId: 'basil', areaId: 'a', name: 'Basil', stage: 'vegetative', addedOn: '2026-01-01', ...over });
  const test = (id: string, areaId: string, over: Partial<SoilTest> = {}): SoilTest => ({ id, ...stamp, areaId, date: '2026-01-02', method: 'kit', ph: 6, ...over });

  it('removes an empty Area and its soil tests, as tombstones', () => {
    const changes = planDeleteArea([area('a'), area('b')], [], [test('t1', 'a'), test('t2', 'b'), test('t3', 'a', { deletedAt: '2026-02-01T00:00:00.000Z' })], 'a', ctx);
    expect(changes).toEqual([
      { store: 'area', put: { ...area('a'), deletedAt: ctx.now, updatedAt: ctx.now } },
      { store: 'soilTest', put: { ...test('t1', 'a'), deletedAt: ctx.now, updatedAt: ctx.now } },
    ]);
  });

  it('is refused while a Plant lives there, a removed one included', () => {
    expect(() => planDeleteArea([area('a')], [plant()], [], 'a', ctx)).toThrow('Plants');
    expect(() => planDeleteArea([area('a')], [plant({ removedOn: '2026-02-01' })], [], 'a', ctx)).toThrow('Plants');
    expect(planDeleteArea([area('a')], [plant({ deletedAt: '2026-02-01T00:00:00.000Z' })], [], 'a', ctx)).toHaveLength(1);
  });

  it('is refused while an Area is inside it, and for an Area that is not there', () => {
    expect(() => planDeleteArea([area('a'), area('c', { parentAreaId: 'a' })], [], [], 'a', ctx)).toThrow('Areas inside');
    expect(() => planDeleteArea([area('a', { deletedAt: 'x' })], [], [], 'a', ctx)).toThrow('does not exist');
    expect(() => planDeleteArea([], [], [], 'a', ctx)).toThrow('does not exist');
  });
});

describe('hiding a clash in an Area (issue #82)', () => {
  const stamp = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
  const area = (over: Partial<Area> = {}): Area => ({ id: 'a', ...stamp, name: 'Berry row', kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...over });

  it('stores the pair, the same whichever guide is named first, and only once', () => {
    const [first] = planSetPairHidden([area()], 'a', 'lavender|blueberry', true, ctx);
    const hidden = (first as { put: Area }).put;
    expect(hidden.dismissedPairs).toEqual(['blueberry|lavender']);
    expect(hidden.updatedAt).toBe(ctx.now);
    const [again] = planSetPairHidden([hidden], 'a', 'blueberry|lavender', true, ctx);
    expect((again as { put: Area }).put.dismissedPairs).toEqual(['blueberry|lavender']);
  });

  it('shows a clash again, and leaves other pairs alone', () => {
    const [change] = planSetPairHidden([area({ dismissedPairs: ['basil|mint', 'blueberry|lavender'] })], 'a', 'lavender|blueberry', false, ctx);
    expect((change as { put: Area }).put.dismissedPairs).toEqual(['basil|mint']);
  });

  it('refuses an Area that is not there and something that is not a pair', () => {
    expect(() => planSetPairHidden([], 'a', 'x|y', true, ctx)).toThrow('does not exist');
    expect(() => planSetPairHidden([area({ deletedAt: 'x' })], 'a', 'x|y', true, ctx)).toThrow('does not exist');
    expect(() => planSetPairHidden([area()], 'a', 'one', true, ctx)).toThrow('two guides');
    expect(() => planSetPairHidden([area()], 'a', 'a|b|c', true, ctx)).toThrow('two guides');
  });
});
