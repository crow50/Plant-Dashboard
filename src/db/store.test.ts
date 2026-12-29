import 'fake-indexeddb/auto';
import { openDB, type IDBPDatabase } from 'idb';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { latestVersion, MIGRATIONS, type Migration } from './migrations';

/** One past the newest step the app ships, so these tests do not move when a step is added. */
const NEXT = latestVersion(MIGRATIONS) + 1;
import {
  openGardenStore,
  UpdateRequiredError,
  type GardenStore,
  type Locks,
  type StoreOptions,
} from './store';

const opened: GardenStore[] = [];
let databases = 0;
const freshName = () => `test-garden-${++databases}`;

async function open(name: string, options: StoreOptions = {}) {
  const store = await openGardenStore({ name, ...options });
  opened.push(store);
  return store;
}

afterEach(() => {
  opened.splice(0).forEach(store => store.close());
  vi.restoreAllMocks();
});

const backForty = { name: 'Back Forty', hardinessZone: '9b' };

describe('the Garden store', () => {
  it('starts with no Garden', async () => {
    const store = await open(freshName());

    expect(store.getSnapshot('garden')).toEqual([]);
  });

  it('reads a created Garden back after reopening', async () => {
    const name = freshName();
    const first = await open(name);
    const created = await first.createGarden(backForty);
    first.close();

    const second = await open(name);

    expect(created).toMatchObject(backForty);
    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(second.getSnapshot('garden')).toEqual([created]);
  });

  it('keeps an edit to the Garden after reopening', async () => {
    const name = freshName();
    const first = await open(name);
    const created = await first.createGarden(backForty);

    await first.updateGarden({ name: 'Front Yard', hardinessZone: '9a' });
    first.close();

    expect((await open(name)).getSnapshot('garden')).toMatchObject([
      { id: created.id, name: 'Front Yard', hardinessZone: '9a' },
    ]);
  });

  it('tells subscribers when a slice changes, and keeps each snapshot stable otherwise', async () => {
    const store = await open(freshName());
    const gardens = store.getSnapshot('garden');
    const plants = store.getSnapshot('plant');
    let notified = 0;
    const unsubscribe = store.subscribe(() => notified++);

    await store.createGarden(backForty);

    expect(notified).toBe(1);
    expect(store.getSnapshot('garden')).not.toBe(gardens);
    expect(store.getSnapshot('garden')).toBe(store.getSnapshot('garden'));
    expect(store.getSnapshot('plant')).toBe(plants);
    unsubscribe();
  });

  it('rejects a write that fails and leaves memory and the database unchanged', async () => {
    const name = freshName();
    const store = await open(name);
    const gardens = store.getSnapshot('garden');
    let notified = 0;
    store.subscribe(() => notified++);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Storage is full', 'QuotaExceededError');
    });

    await expect(store.createGarden(backForty)).rejects.toMatchObject({ name: 'QuotaExceededError' });

    expect(store.getSnapshot('garden')).toBe(gardens);
    expect(notified).toBe(0);
    expect((await open(name)).getSnapshot('garden')).toEqual([]);
  });

  it('never opens a database written by a newer version of the app', async () => {
    const name = freshName();
    (await openDB(name, NEXT)).close();

    await expect(openGardenStore({ name })).rejects.toBeInstanceOf(UpdateRequiredError);
  });

  it('closes and asks for an update when another tab opens a newer version', async () => {
    const name = freshName();
    const store = await open(name);
    let notified = 0;
    store.subscribe(() => notified++);
    expect(store.getStatus()).toBe('ready');

    // Would stay blocked, and time out, if the store kept its connection open.
    (await openDB(name, NEXT)).close();

    expect(store.getStatus()).toBe('update-required');
    expect(notified).toBe(1);
    await expect(store.createGarden(backForty)).rejects.toBeInstanceOf(UpdateRequiredError);
  });

  it('runs data migrations on the stored records when it upgrades the database', async () => {
    const name = freshName();
    const first = await open(name);
    await first.createGarden(backForty);
    first.close();
    const rename: Migration = {
      version: NEXT,
      data: s => ({ ...s, garden: s.garden.map(g => ({ ...g, name: 'Renamed' })) }),
    };

    const second = await open(name, { migrations: [...MIGRATIONS, rename] });

    expect(second.getSnapshot('garden')).toMatchObject([{ name: 'Renamed' }]);
  });

  it('moves containers from Areas to Plants when a version 1 database upgrades (issue #203)', async () => {
    const name = freshName();
    // A database as version 1 of the app left it: a container Area with a Plant in it.
    const first = await open(name, { migrations: [MIGRATIONS[0]] });
    first.close();
    const stamp = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
    const raw = await openDB(name, 1);
    await raw.put('area', { id: 'pots', ...stamp, name: 'Patio pots', kind: 'container', containerSize: '1 gallon', containerMaterial: 'fabric', sheltered: false, heated: false, dismissedPairs: [] });
    await raw.put('plant', { id: 'aloe', ...stamp, guideId: 'aloe-vera', areaId: 'pots', name: 'Aloe vera', stage: 'vegetative', addedOn: '2026-01-01' });
    raw.close();

    const upgraded = await open(name);

    expect(upgraded.getSnapshot('area')[0]).toMatchObject({ name: 'Patio pots', kind: 'other' });
    expect(upgraded.getSnapshot('area')[0]).not.toHaveProperty('containerSize');
    expect(upgraded.getSnapshot('plant')[0]).toMatchObject({ container: { size: { amount: 1, unit: 'gallon' }, material: 'fabric' } });
  });

  it('leaves the old version untouched when a migration fails', async () => {
    const name = freshName();
    const first = await open(name);
    const created = await first.createGarden(backForty);
    first.close();
    const broken: Migration = {
      version: NEXT,
      data: () => {
        throw new Error('bad step');
      },
    };

    await expect(openGardenStore({ name, migrations: [...MIGRATIONS, broken] })).rejects.toThrow();

    expect((await open(name)).getSnapshot('garden')).toEqual([created]);
  });

  it('shows what another tab wrote', async () => {
    const name = freshName();
    const thisTab = await open(name);
    const otherTab = await open(name);
    let notified = 0;
    thisTab.subscribe(() => notified++);

    const created = await otherTab.createGarden(backForty);

    await vi.waitFor(() => expect(thisTab.getSnapshot('garden')).toEqual([created]));
    expect(notified).toBe(1);
  });
});

describe('a tab the owner is not looking at', () => {
  const visibility = (state: DocumentVisibilityState) =>
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);

  /** Resolves once a message another tab posts has had time to be handled. */
  const delivered = (name: string) =>
    new Promise<void>(resolve => {
      const channel = new BroadcastChannel(name);
      channel.onmessage = () => {
        channel.close();
        setTimeout(resolve, 20);
      };
    });

  // A phone can freeze a hidden tab partway through a read, and every other window's write then
  // waits on that open transaction.
  it('does not read another tab\'s writes until it is looked at again', async () => {
    const name = freshName();
    const hiddenTab = await open(name);
    const otherTab = await open(name);
    visibility('hidden');
    const reads = vi.spyOn(IDBObjectStore.prototype, 'get');
    const arrived = delivered(name);

    const created = await otherTab.createGarden(backForty);
    await arrived;

    expect(reads).not.toHaveBeenCalled();
    expect(hiddenTab.getSnapshot('garden')).toEqual([]);

    visibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    await vi.waitFor(() => expect(hiddenTab.getSnapshot('garden')).toEqual([created]));
  });
});

// A plain connection beside the store, to arrange and inspect what commands cannot reach yet.
async function inDatabase<T>(name: string, work: (db: IDBPDatabase) => Promise<T>) {
  const db = await openDB(name);
  try {
    return await work(db);
  } finally {
    db.close();
  }
}

describe('tombstones when the app opens', () => {
  const tombstone = (id: string) => ({
    id,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    deletedAt: '2026-01-02T00:00:00.000Z',
  });
  const on = (instant: string) => ({ now: () => new Date(instant) });
  const bury = (name: string, id: string) => inDatabase(name, db => db.put('plant', tombstone(id)));
  const buried = (name: string) => inDatabase(name, db => db.getAllKeys('plant'));

  /** A database that already exists, so later opens find something to purge. */
  async function seeded(id: string) {
    const name = freshName();
    (await open(name, on('2026-01-01T12:00:00'))).close();
    await bury(name, id);
    return name;
  }

  it('purges those more than 90 days old', async () => {
    const name = await seeded('old');

    await open(name, on('2026-06-01T12:00:00'));

    expect(await buried(name)).toEqual([]);
  });

  it('does so once a day', async () => {
    const name = await seeded('old');
    (await open(name, on('2026-06-01T08:00:00'))).close();

    await bury(name, 'another');
    (await open(name, on('2026-06-01T20:00:00'))).close();
    expect(await buried(name)).toEqual(['another']);

    await open(name, on('2026-06-02T08:00:00'));
    expect(await buried(name)).toEqual([]);
  });

  it('leaves it to the tab that holds the lock, and tries again next open', async () => {
    const name = await seeded('old');
    const heldElsewhere: Locks = { request: async (_name, _options, run) => run(null) };

    (await open(name, { ...on('2026-06-01T08:00:00'), locks: heldElsewhere })).close();
    expect(await buried(name)).toEqual(['old']);

    await open(name, on('2026-06-01T09:00:00'));
    expect(await buried(name)).toEqual([]);
  });

  it('still opens the Garden when the purge fails', async () => {
    const name = await seeded('old');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementationOnce(() => {
      throw new DOMException('Storage is full', 'QuotaExceededError');
    });

    const store = await open(name, on('2026-06-01T08:00:00'));

    expect(store.getStatus()).toBe('ready');
    expect(await buried(name)).toEqual(['old']);
  });
});

describe('Log Entries', () => {
  const entry = (id: string, plantId: string, date: string, deletedAt?: string) => ({
    id,
    plantId,
    date,
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
    ...(deletedAt && { deletedAt }),
  });

  it('are read on demand for one Plant, oldest first, without deleted ones', async () => {
    const name = freshName();
    const store = await open(name);
    await inDatabase(name, async db => {
      await db.put('logEntry', entry('later', 'fig', '2026-03-20'));
      await db.put('logEntry', entry('earlier', 'fig', '2026-03-02'));
      await db.put('logEntry', entry('gone', 'fig', '2026-03-10', '2026-03-11T00:00:00.000Z'));
      await db.put('logEntry', entry('other-plant', 'pear', '2026-03-05'));
    });

    const entries = await store.logEntriesFor('fig');

    expect(entries.map(e => e.id)).toEqual(['earlier', 'later']);
  });
});

describe('backing up and restoring', () => {
  const kitchen = { name: 'Kitchen', kind: 'bed' as const, sheltered: false, heated: false };

  it('reads every record of every store, tombstones included', async () => {
    const name = freshName();
    const store = await open(name);
    const created = await store.createGarden(backForty);
    await inDatabase(name, async db => {
      await db.put('logEntry', {
        id: 'l1', createdAt: created.createdAt, updatedAt: created.createdAt, date: '2026-03-02', kind: 'water',
      });
      await db.put('plant', {
        id: 'gone', createdAt: created.createdAt, updatedAt: created.createdAt, deletedAt: created.createdAt,
      });
    });

    const snapshot = await store.readSnapshot();

    expect(snapshot.garden).toEqual([created]);
    expect(snapshot.logEntry.map(e => e.id)).toEqual(['l1']);
    expect(snapshot.plant.map(p => p.id)).toEqual(['gone']);
    expect(snapshot.area).toEqual([]);
  });

  it('restores a snapshot on an empty device, into memory and the database', async () => {
    const source = await open(freshName());
    await source.createGarden(backForty);
    await source.createArea(kitchen);
    const snapshot = await source.readSnapshot();
    const name = freshName();
    const target = await open(name);

    const changes = await target.importSnapshot(snapshot, 'replace');

    expect(changes.length).toBe(2);
    expect(target.getSnapshot('garden')).toEqual(snapshot.garden);
    expect(target.getSnapshot('area')).toEqual(snapshot.area);
    target.close();
    expect((await open(name)).getSnapshot('area')).toEqual(snapshot.area);
  });

  it('replaces what the device holds, deleting records the file lacks', async () => {
    const source = await open(freshName());
    await source.createGarden(backForty);
    const snapshot = await source.readSnapshot();
    const target = await open(freshName());
    await target.createGarden({ name: 'Other', hardinessZone: '5a' });
    await target.createArea(kitchen);

    await target.importSnapshot(snapshot, 'replace');

    expect(target.getSnapshot('garden')).toEqual(snapshot.garden);
    expect(target.getSnapshot('area')).toEqual([]);
    expect((await target.readSnapshot()).area).toEqual([]);
  });

  it('merges without deleting what the file lacks', async () => {
    const store = await open(freshName());
    await store.createGarden(backForty);
    const area = await store.createArea(kitchen);
    const snapshot = { ...(await store.readSnapshot()), area: [] };

    await store.importSnapshot(snapshot, 'merge');

    expect(store.getSnapshot('area')).toEqual([area]);
  });

  it('writes nothing when the import fails part way', async () => {
    const name = freshName();
    const store = await open(name);
    await store.createGarden(backForty);
    const source = await open(freshName());
    await source.createGarden({ name: 'Other', hardinessZone: '5a' });
    await source.createArea(kitchen);
    const incoming = await source.readSnapshot();
    const before = await store.readSnapshot();
    const gardens = store.getSnapshot('garden');
    const realPut = IDBObjectStore.prototype.put;
    let puts = 0;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      if (++puts === 2) throw new DOMException('Storage is full', 'QuotaExceededError');
      return realPut.apply(this, args);
    });

    await expect(store.importSnapshot(incoming, 'replace')).rejects.toMatchObject({
      name: 'QuotaExceededError',
    });

    expect(store.getSnapshot('garden')).toBe(gardens);
    expect(await store.readSnapshot()).toEqual(before);
  });

  it('erases every record on the device', async () => {
    const name = freshName();
    const store = await open(name);
    await store.createGarden(backForty);
    await store.createArea(kitchen);

    await store.eraseAll();

    expect(store.getSnapshot('garden')).toEqual([]);
    expect(store.getSnapshot('area')).toEqual([]);
    const snapshot = await store.readSnapshot();
    expect(Object.values(snapshot).flat()).toEqual([]);
  });

  it("tells the owner's own changes apart from imports, erasing and housekeeping", async () => {
    const changed: string[] = [];
    const store = await open(freshName(), { onUserChange: now => changed.push(now) });
    const source = await open(freshName());
    await source.createGarden(backForty);

    await store.createGarden(backForty);
    expect(changed).toHaveLength(1);

    await store.importSnapshot(await source.readSnapshot(), 'replace');
    await store.eraseAll();
    expect(changed).toHaveLength(1);
  });
});

describe('syncing with the Drive (issue #84)', () => {
  const file = (over = {}) => ({
    header: { exportedAt: '2026-12-27T10:00:00.000Z', deviceId: 'phone-2', compactedThrough: null, gardenId: 'g-1' },
    snapshot: { garden: [], area: [], plant: [], customPlantGuide: [], task: [], logEntry: [], supply: [], soilTest: [], ...over },
  });

  it('writes what the Drive has that this device lacks, in one go, and says nothing is left to upload when the Drive has it all', async () => {
    const store = await open(freshName());
    await store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    const mine = await store.readSnapshot();
    const remote = file({
      garden: mine.garden,
      area: [{ id: 'theirs', createdAt: '2026-12-27T09:00:00.000Z', updatedAt: '2026-12-27T09:00:00.000Z', name: 'From the other phone', kind: 'bed', sheltered: false, heated: false, dismissedPairs: [] }],
    });
    remote.header.gardenId = mine.garden[0].id;
    const plan = await store.syncWith(remote, { deviceId: 'phone-1', lastSyncedAt: null });
    expect(plan.kind).toBe('merged');
    expect(store.getSnapshot('area').map(a => a.name)).toContain('From the other phone');
    // The Drive already holds this device's Garden and the other phone's Area: nothing is left to upload.
    if (plan.kind === 'merged') expect(plan.push).toBeNull();
  });

  it('is not an edit the owner made: the backup reminder is not touched', async () => {
    let userChanges = 0;
    const store = await open(freshName(), { onUserChange: () => void userChanges++ });
    await store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    userChanges = 0;
    await store.syncWith(null, { deviceId: 'phone-1', lastSyncedAt: null });
    expect(userChanges).toBe(0);
  });

  it('keeps a deletion the Drive has not been told of when the day\'s tombstone clean-up runs', async () => {
    const name = freshName();
    const first = await open(name);
    await first.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    const { garden } = await first.readSnapshot();
    first.close();
    // Reopened a long time later, with the last sync before the deletion: the old tombstone must stay.
    const old = '2026-01-01T00:00:00.000Z';
    const raw = await openDB(name);
    await raw.put('area', { id: 'gone', createdAt: old, updatedAt: old, deletedAt: old, name: 'x', kind: 'bed', sheltered: false, heated: false, dismissedPairs: [] });
    raw.close();
    localStorage.removeItem(`${name}:purged-on`);
    const reopened = await open(name, { now: () => new Date('2026-12-27T00:00:00.000Z'), lastSyncAt: () => '2025-06-01T00:00:00.000Z' });
    expect((await reopened.readSnapshot()).area.map(a => a.id)).toContain('gone');
    expect(garden).toHaveLength(1);
  });
});
