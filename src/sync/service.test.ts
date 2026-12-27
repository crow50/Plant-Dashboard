import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBackup } from '../backup/file';
import { openGardenStore, type GardenStore } from '../db/store';
import { NeedsSignIn, SyncUnavailable } from './auth';
import { DriveAuthError, DriveUnavailable } from './drive';
import { gardenChoice, keepThisGarden, resetService, stockChecks, syncNow, syncing, takeDriveGarden, type ServiceDeps } from './service';
import { INITIAL, readSyncState, updateSyncState } from './state';

let names = 0;
const opened: GardenStore[] = [];
let text: string | null;
let version: number;
let calls: string[];
let failure: Error | null;
let online: boolean;
let elsewhere: boolean;

const drive: ServiceDeps['drive'] = {
  find: async () => (failure ? Promise.reject(failure) : text === null ? null : { id: 'f1', version: String(version) }),
  read: async () => text!,
  version: async () => String(version),
  create: async body => (calls.push('create'), (text = body), (version = 1), { id: 'f1', version: '1' }),
  update: async (_id, body) => (calls.push('update'), (text = body), version++, { id: 'f1', version: String(version) }),
  remove: async () => {},
};
const deps = (): ServiceDeps => ({
  auth: undefined as never,
  drive,
  now: () => '2026-12-27T12:00:00.000Z',
  online: () => online,
  exclusive: async run => (elsewhere ? 'elsewhere' : run()),
});

async function store(garden = true) {
  const s = await openGardenStore({ name: `service-test-${++names}` });
  opened.push(s);
  if (garden) await s.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
  return s;
}
const connect = () => updateSyncState(() => ({ ...INITIAL, clientId: 'c', refreshToken: 'r', accessToken: 'a', accessExpiresAt: Date.now() + 3600_000 }));

beforeEach(() => {
  localStorage.clear();
  updateSyncState(() => INITIAL);
  resetService();
  text = null;
  version = 0;
  calls = [];
  failure = null;
  online = true;
  elsewhere = false;
});
afterEach(() => opened.splice(0).forEach(s => s.close()));

describe('syncing now', () => {
  it('does nothing and asks nothing of Google when the phone is not connected', async () => {
    expect(await syncNow(await store(), deps())).toEqual({ kind: 'not-connected' });
    expect(readSyncState().lastResult).toBeNull();
  });

  it('records a good run: when it began, and that it went well', async () => {
    connect();
    const result = await syncNow(await store(), deps());
    expect(result).toMatchObject({ kind: 'synced', pushed: true });
    expect(readSyncState()).toMatchObject({ lastSyncedAt: '2026-12-27T12:00:00.000Z', lastResult: { at: '2026-12-27T12:00:00.000Z', outcome: 'ok' } });
    expect(syncing.get()).toBe(false);
  });

  it('runs one at a time: a second ask while one is under way gets the same run', async () => {
    connect();
    const s = await store();
    const [first, second] = await Promise.all([syncNow(s, deps()), syncNow(s, deps())]);
    expect(first).toBe(second);
    expect(calls.filter(call => call === 'create')).toHaveLength(1);
  });

  it('stays out of the way of another window that is already syncing', async () => {
    connect();
    elsewhere = true;
    expect(await syncNow(await store(), deps())).toEqual({ kind: 'elsewhere' });
    expect(calls).toEqual([]);
  });

  it('is quiet while offline: it does not report a failure, and the last result is left as it was', async () => {
    connect();
    online = false;
    expect(await syncNow(await store(), deps())).toEqual({ kind: 'offline' });
    expect(readSyncState().lastResult).toBeNull();
  });
});

describe('when something goes wrong, it is said plainly and nothing is lost', () => {
  it('says to sign in again when the sign-in is over', async () => {
    connect();
    failure = new NeedsSignIn();
    expect(await syncNow(await store(), deps())).toEqual({ kind: 'needs-sign-in' });
    expect(readSyncState().lastResult).toMatchObject({ outcome: 'needs-sign-in' });
    failure = new DriveAuthError();
    expect(await syncNow(await store(), deps())).toEqual({ kind: 'needs-sign-in' });
  });

  it('says Google could not be reached, and keeps the last good time', async () => {
    connect();
    updateSyncState(state => ({ ...state, lastSyncedAt: '2026-12-26T09:00:00.000Z' }));
    for (const error of [new SyncUnavailable(), new DriveUnavailable()]) {
      failure = error;
      const result = await syncNow(await store(), deps());
      expect(result).toMatchObject({ kind: 'failed', message: expect.stringContaining("Couldn't reach Google") });
    }
    expect(readSyncState()).toMatchObject({ lastSyncedAt: '2026-12-26T09:00:00.000Z', lastResult: { outcome: 'failed' } });
  });

  it('reports an unexpected fault without alarming, and logs it', async () => {
    connect();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    failure = new Error('boom');
    const result = await syncNow(await store(), deps());
    expect(result).toMatchObject({ kind: 'failed', message: expect.stringContaining('Nothing was lost') });
    expect(log).toHaveBeenCalled();
  });

  it('says an unreadable Drive file was left alone', async () => {
    connect();
    text = 'not a backup';
    version = 2;
    await syncNow(await store(), deps());
    expect(readSyncState().lastResult).toMatchObject({ outcome: 'unreadable', message: expect.stringContaining('left alone') });
    expect(text).toBe('not a backup');
  });
});

describe('the Drive holds another Garden', () => {
  async function standoff() {
    connect();
    const theirs = await store();
    text = buildBackup(await theirs.readSnapshot(), { exportedAt: '2026-12-27T10:00:00.000Z', deviceId: 'phone-z' });
    version = 4;
    const mine = await store();
    await mine.createArea({ name: 'Mine', kind: 'bed', sheltered: false, heated: false });
    await syncNow(mine, deps());
    return { mine, theirs };
  }

  it('asks the owner, changing neither side', async () => {
    const { mine } = await standoff();
    expect(gardenChoice.get()).toMatchObject({ fileId: 'f1' });
    expect(readSyncState().lastResult).toMatchObject({ outcome: 'different-garden' });
    expect(mine.getSnapshot('area').map(a => a.name)).toEqual(['Mine']);
    expect(calls).toEqual([]);
  });

  it('"use the Drive Garden" replaces this phone\'s with it', async () => {
    const { mine, theirs } = await standoff();
    await takeDriveGarden(mine, gardenChoice.get()!, deps());
    expect(mine.getSnapshot('garden')[0].id).toBe(theirs.getSnapshot('garden')[0].id);
    expect(mine.getSnapshot('area')).toEqual([]);
    expect(gardenChoice.get()).toBeNull();
    expect(readSyncState().lastResult).toMatchObject({ outcome: 'ok' });
  });

  it('"keep this phone\'s" replaces the Drive file with this phone\'s Garden, and the next run goes through', async () => {
    const { mine } = await standoff();
    await keepThisGarden(mine, gardenChoice.get()!, deps());
    expect(calls).toEqual(['update']);
    expect(JSON.parse(text!).gardenId).toBe(mine.getSnapshot('garden')[0].id);
    expect(gardenChoice.get()).toBeNull();
    expect(await syncNow(mine, deps())).toMatchObject({ kind: 'synced' });
  });
});

describe('a good run clears what an earlier one left', () => {
  it('removes a pending choice and keeps the list of supplies to check', async () => {
    connect();
    gardenChoice.set({ fileId: 'x', text: '', file: undefined as never });
    stockChecks.set(['old']);
    await syncNow(await store(), deps());
    expect(gardenChoice.get()).toBeNull();
    expect(stockChecks.get()).toEqual([]);
  });
});
