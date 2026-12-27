import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../backup/file';
import { openGardenStore, type GardenStore } from '../db/store';
import { latestVersion, MIGRATIONS } from '../db/migrations';
import { runSync, MAX_TRIES, type RunDeps } from './run';

// Two phones and one Drive: the whole run, with real stores (issue #84).
class FakeDrive {
  text: string | null = null;
  version = 0;
  /** Another phone writes at this moment of this run, to test the notice of a write in the middle. */
  between: (() => void) | null = null;
  reads = 0;
  writes = 0;
  async find() {
    return this.text === null ? null : { id: 'file-1', version: String(this.version) };
  }
  async read() {
    this.reads++;
    return this.text!;
  }
  async version_() {
    return String(this.version);
  }
  async create(text: string) {
    this.text = text;
    this.version = 1;
    this.writes++;
    return { id: 'file-1', version: '1' };
  }
  async update(_id: string, text: string) {
    this.text = text;
    this.version++;
    this.writes++;
    return { id: 'file-1', version: String(this.version) };
  }
}
// `version(id)` is the Drive's current version: the hook lets another phone write just before it is asked.
const driveFor = (drive: FakeDrive): RunDeps['drive'] => ({
  find: () => drive.find(),
  read: () => drive.read(),
  version: async () => {
    drive.between?.();
    return String(drive.version);
  },
  create: text => drive.create(text),
  update: (id, text) => drive.update(id, text),
});

let names = 0;
const opened: GardenStore[] = [];
async function phone(deviceId: string, clock = { now: '2026-12-27T12:00:00.000Z' }) {
  const store = await openGardenStore({ name: `run-test-${++names}`, now: () => new Date(clock.now) });
  opened.push(store);
  let lastSyncedAt: string | null = null;
  return {
    store,
    clock,
    deviceId,
    lastSyncedAt: () => lastSyncedAt,
    async sync(drive: FakeDrive) {
      const result = await runSync({ drive: driveFor(drive), store, deviceId: () => deviceId, now: () => clock.now, lastSyncedAt: () => lastSyncedAt });
      if (result.kind === 'synced') lastSyncedAt = result.at;
      return result;
    },
  };
}
afterEach(() => opened.splice(0).forEach(store => store.close()));

const bed = (name: string) => ({ name, kind: 'bed' as const, sheltered: false, heated: false });
const areas = (store: GardenStore) => store.getSnapshot('area').map(a => a.name).sort();

describe('the first phone', () => {
  it('makes the Drive file when there is none, holding its Garden', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' }, [{ ...bed('Raised bed'), permacultureZone: 1 }]);
    const result = await a.sync(drive);
    expect(result).toMatchObject({ kind: 'synced', pushed: true });
    const parsed = parseBackup(drive.text!);
    expect(parsed.ok && parsed.header.deviceId).toBe('phone-a');
    expect(parsed.ok && parsed.snapshot.area.map(x => x.name)).toEqual(['Raised bed']);
  });

  it('does nothing at all for an empty phone with an empty Drive', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    expect(await a.sync(drive)).toMatchObject({ kind: 'synced', pushed: false });
    expect(drive.text).toBeNull();
  });

  it('a second run with nothing new uploads nothing', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    await a.sync(drive);
    const writes = drive.writes;
    expect(await a.sync(drive)).toMatchObject({ kind: 'synced', pushed: false });
    expect(drive.writes).toBe(writes);
  });
});

describe('a second phone', () => {
  async function connectedPair() {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' }, [bed('Raised bed')]);
    await a.sync(drive);
    const b = await phone('phone-b');
    return { drive, a, b };
  }

  it('an empty phone takes the Garden from the Drive with no question, and uploads nothing', async () => {
    const { drive, a, b } = await connectedPair();
    const writes = drive.writes;
    expect(await b.sync(drive)).toMatchObject({ kind: 'synced', restored: true, pushed: false });
    expect(areas(b.store)).toEqual(['Raised bed']);
    expect(b.store.getSnapshot('garden')[0].id).toBe(a.store.getSnapshot('garden')[0].id);
    expect(drive.writes).toBe(writes);
  });

  it('edits made on each phone end up on both, whoever syncs first', async () => {
    const { drive, a, b } = await connectedPair();
    await b.sync(drive);
    await a.store.createArea(bed('From A'));
    await b.store.createArea(bed('From B'));
    await a.sync(drive);
    expect(await b.sync(drive)).toMatchObject({ pushed: true });
    await a.sync(drive);
    expect(areas(a.store)).toEqual(['From A', 'From B', 'Raised bed']);
    expect(areas(b.store)).toEqual(['From A', 'From B', 'Raised bed']);
  });

  it('a deletion on one phone reaches the other, and does not come back', async () => {
    const { drive, a, b } = await connectedPair();
    await b.sync(drive);
    const [area] = a.store.getSnapshot('area');
    a.clock.now = '2026-12-27T13:00:00.000Z';
    await a.store.deleteArea(area.id);
    await a.sync(drive);
    b.clock.now = '2026-12-27T14:00:00.000Z';
    await b.sync(drive);
    expect(areas(b.store)).toEqual([]);
    await a.sync(drive);
    await b.sync(drive);
    expect(areas(a.store)).toEqual([]);
    expect(areas(b.store)).toEqual([]);
  });

  it('is not an edit by the owner, so the backup reminder is not touched by what comes in', async () => {
    const drive = new FakeDrive();
    let changes = 0;
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    await a.sync(drive);
    const store = await openGardenStore({ name: `run-test-${++names}`, onUserChange: () => void changes++ });
    opened.push(store);
    await runSync({ drive: driveFor(drive), store, deviceId: () => 'phone-b', now: () => '2026-12-27T12:00:00.000Z', lastSyncedAt: () => null });
    expect(changes).toBe(0);
  });
});

describe('another phone writing in the middle of a run', () => {
  it('is noticed by the file\'s version: this phone reads again and merges, so nothing is written over', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' }, [bed('Raised bed')]);
    await a.sync(drive);
    const b = await phone('phone-b');
    await b.sync(drive);

    await a.store.createArea(bed('From A'));
    await b.store.createArea(bed('From B'));
    // After A has read the Drive but before it writes, B uploads.
    let fired = false;
    drive.between = () => {
      if (fired) return;
      fired = true;
      drive.between = null;
      void b.sync(drive);
    };
    const reads = drive.reads;
    const result = await a.sync(drive);
    await new Promise(resolve => setTimeout(resolve, 50)); // B's own run finishes
    expect(result).toMatchObject({ kind: 'synced', pushed: true });
    expect(drive.reads - reads).toBeGreaterThanOrEqual(2); // A read again
    const onDrive = parseBackup(drive.text!);
    expect(onDrive.ok && onDrive.snapshot.area.map(x => x.name).sort()).toEqual(['From A', 'From B', 'Raised bed']);
  });

  it('gives up after three tries and says busy, having changed nothing on the Drive', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    await a.sync(drive);
    await a.store.createArea(bed('From A'));
    drive.between = () => void drive.version++; // somebody writes every time
    const writes = drive.writes;
    const reads = drive.reads;
    expect(await a.sync(drive)).toEqual({ kind: 'busy' });
    expect(drive.reads - reads).toBe(MAX_TRIES);
    expect(drive.writes).toBe(writes);
    // Nothing is lost here either: the edit is still on this phone.
    expect(areas(a.store)).toEqual(['From A']);
  });

  it('two phones making the first file at the same moment end up in one file', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    // The other phone's file: same Garden, one more Area. It appears after this phone's first look and before it would create.
    const other = await phone('phone-b');
    await other.store.syncWith(null, { deviceId: 'phone-b', lastSyncedAt: null });
    const theirs = parseBackup(buildBackup(await a.store.readSnapshot(), { exportedAt: '2026-12-27T11:59:00.000Z', deviceId: 'phone-b' }));
    if (!theirs.ok) throw new Error('fixture');
    await a.store.createArea(bed('Only on A'));
    const withArea = buildBackup({ ...theirs.snapshot, area: [{ id: 'b-area', createdAt: '2026-12-27T11:00:00.000Z', updatedAt: '2026-12-27T11:00:00.000Z', name: 'From the other phone', kind: 'bed', sheltered: false, heated: false, dismissedPairs: [] }] }, { exportedAt: '2026-12-27T11:59:00.000Z', deviceId: 'phone-b' });
    let finds = 0;
    const realFind = drive.find.bind(drive);
    drive.find = async () => {
      if (++finds === 2) {
        drive.text = withArea;
        drive.version = 1;
      }
      return realFind();
    };
    let created = 0;
    const realCreate = drive.create.bind(drive);
    drive.create = async text => (created++, realCreate(text));

    const result = await a.sync(drive);
    expect(result.kind).toBe('synced');
    expect(created, 'this phone must not make a second file').toBe(0);
    expect(areas(a.store)).toEqual(['From the other phone', 'Only on A']);
    const onDrive = parseBackup(drive.text!);
    expect(onDrive.ok && onDrive.snapshot.area.map(x => x.name).sort()).toEqual(['From the other phone', 'Only on A']);
  });
});

describe('a file that is not what it should be', () => {
  it('is never written over: a damaged file is reported and the Drive is left as it was', async () => {
    const drive = new FakeDrive();
    drive.text = 'this is not a backup';
    drive.version = 3;
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    expect(await a.sync(drive)).toMatchObject({ kind: 'unreadable' });
    expect(drive.text).toBe('this is not a backup');
    expect(drive.writes).toBe(0);
    expect(a.store.getSnapshot('garden')).toHaveLength(1);
  });

  it('from a newer version of the app asks for an update, and changes nothing', async () => {
    const drive = new FakeDrive();
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    drive.text = buildBackup(await a.store.readSnapshot(), { exportedAt: '2026-12-27T10:00:00.000Z', deviceId: 'phone-z' }).replace(`"schemaVersion":${latestVersion(MIGRATIONS)}`, `"schemaVersion":${latestVersion(MIGRATIONS) + 1}`);
    drive.version = 2;
    expect(await a.sync(drive)).toEqual({ kind: 'update-required' });
    expect(drive.writes).toBe(0);
  });

  it('another Garden\'s file is never merged: nothing changes, and the owner is asked', async () => {
    const drive = new FakeDrive();
    const other = await phone('phone-z');
    await other.store.createGarden({ name: 'Someone else\'s', hardinessZone: '5a' }, [bed('Theirs')]);
    await other.sync(drive);
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' }, [bed('Mine')]);
    const before = drive.text;
    const result = await a.sync(drive);
    expect(result).toMatchObject({ kind: 'different-garden', fileId: 'file-1' });
    expect(drive.text).toBe(before);
    expect(areas(a.store)).toEqual(['Mine']);
  });
});

describe('when the Drive cannot be reached', () => {
  it('leaves this phone as it was, and lets the error through for the caller to report', async () => {
    const a = await phone('phone-a');
    await a.store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
    const broken: RunDeps['drive'] = { ...driveFor(new FakeDrive()), find: async () => Promise.reject(new Error('offline')) };
    await expect(runSync({ drive: broken, store: a.store, deviceId: () => 'a', now: () => 'x', lastSyncedAt: () => null })).rejects.toThrow('offline');
    expect(a.store.getSnapshot('garden')).toHaveLength(1);
  });
});
