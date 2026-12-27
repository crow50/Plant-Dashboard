// What the app does when it syncs (issue #84): one run at a time, the outcome kept on the device, every failure turned into
// something the owner can read. The steps of a run are in `run.ts`; the rules of the merge in `plan.ts`.
import { buildBackup } from '../backup/file';
import { deviceId as thisDevice } from '../backup/state';
import { signal } from '../pwa/signal';
import type { GardenStore } from '../db/store';
import { browserDeps, googleAccessToken, NeedsSignIn, SyncUnavailable, type AuthDeps } from './auth';
import { driveClient, DriveAuthError, DriveUnavailable, type DriveClient } from './drive';
import type { RemoteFile } from './plan';
import { runSync, type RunResult } from './run';
import { isConnected, readSyncState, updateSyncState, type Outcome } from './state';

/** The Drive holds another Garden than this phone's: nothing is merged until the owner picks a side. */
export interface GardenChoice {
  fileId: string;
  /** The Drive file as it is, so the owner can keep a copy of it first. */
  text: string;
  file: RemoteFile;
}
export const gardenChoice = signal<GardenChoice | null>(null);
/** True while a run is under way here. */
export const syncing = signal(false);
/** Supplies whose quantity two phones both changed in the last run: the Shed offers a check (not built yet). */
export const stockChecks = signal<string[]>([]);

export interface ServiceDeps {
  auth: AuthDeps;
  drive: DriveClient;
  now: () => string;
  online: () => boolean;
  /** Tries to take the run lock: false when another window of the app is syncing. */
  exclusive: <T>(run: () => Promise<T>) => Promise<T | 'elsewhere'>;
}

const realDrive = (auth: AuthDeps) => driveClient(({ fresh }) => googleAccessToken(auth, { fresh }));

export const browserService = (): ServiceDeps => ({
  auth: browserDeps,
  drive: realDrive(browserDeps),
  now: () => new Date().toISOString(),
  online: () => navigator.onLine,
  exclusive: async run => {
    if (!navigator.locks) return run();
    return navigator.locks.request('plant-dashboard:sync-run', { ifAvailable: true }, async lock => (lock ? run() : 'elsewhere'));
  },
});

const record = (at: string, outcome: Outcome, message?: string, extra: { lastSyncedAt?: string } = {}) =>
  updateSyncState(state => ({ ...state, ...extra, lastResult: { at, outcome, ...(message && { message }) } }));

export type SyncNowResult = RunResult | { kind: 'not-connected' } | { kind: 'elsewhere' } | { kind: 'offline' } | { kind: 'needs-sign-in' } | { kind: 'failed'; message: string };

let inFlight: Promise<SyncNowResult> | null = null;

/** One sync, or the one already under way. Never throws: what went wrong is the result, and is kept for Settings to show. */
export function syncNow(store: GardenStore, deps: ServiceDeps = browserService()): Promise<SyncNowResult> {
  if (inFlight) return inFlight;
  inFlight = (async (): Promise<SyncNowResult> => {
    if (!isConnected(readSyncState())) return { kind: 'not-connected' };
    // Offline is quiet: the last sync time just ages. A failed request while online is worth saying.
    if (!deps.online()) return { kind: 'offline' };
    syncing.set(true);
    try {
      const outcome = await deps.exclusive(() => run(store, deps));
      return outcome === 'elsewhere' ? { kind: 'elsewhere' } : outcome;
    } finally {
      syncing.set(false);
      inFlight = null;
    }
  })();
  return inFlight;
}

async function run(store: GardenStore, deps: ServiceDeps): Promise<SyncNowResult> {
  try {
    const result = await runSync({ drive: deps.drive, store, deviceId: thisDevice, now: deps.now, lastSyncedAt: () => readSyncState().lastSyncedAt });
    const at = deps.now();
    switch (result.kind) {
      case 'synced':
        gardenChoice.set(null);
        stockChecks.set(result.stockChecks);
        record(at, 'ok', undefined, { lastSyncedAt: result.at });
        break;
      case 'different-garden':
        gardenChoice.set({ fileId: result.fileId, text: result.text, file: result.file });
        record(at, 'different-garden', 'Your Drive holds a different Garden from this phone\'s.');
        break;
      case 'unreadable':
        record(at, 'unreadable', `The file in your Drive could not be read, so it was left alone. ${result.message}`);
        break;
      case 'update-required':
        record(at, 'update-required', 'The Drive file was saved by a newer version of the app. Update the app, then sync again.');
        break;
      case 'busy':
        record(at, 'busy', 'Another phone was syncing at the same time. It will try again.');
        break;
    }
    return result;
  } catch (error) {
    const at = deps.now();
    if (error instanceof NeedsSignIn || error instanceof DriveAuthError) {
      record(at, 'needs-sign-in', 'Sign in to Google again to carry on syncing.');
      return { kind: 'needs-sign-in' };
    }
    const message =
      error instanceof SyncUnavailable || error instanceof DriveUnavailable
        ? "Couldn't reach Google just now. It will try again."
        : "Something went wrong while syncing. Nothing was lost on this phone.";
    if (!(error instanceof SyncUnavailable || error instanceof DriveUnavailable)) console.error(error);
    record(at, 'failed', message);
    return { kind: 'failed', message };
  }
}

/** Choice one: the Drive's Garden replaces this phone's. */
export async function takeDriveGarden(store: GardenStore, choice: GardenChoice, deps: ServiceDeps = browserService()) {
  await store.importSnapshot(choice.file.snapshot, 'replace');
  gardenChoice.set(null);
  record(deps.now(), 'ok', undefined, { lastSyncedAt: deps.now() });
}

/** Choice two: this phone's Garden replaces the Drive's. */
export async function keepThisGarden(store: GardenStore, choice: GardenChoice, deps: ServiceDeps = browserService()) {
  const now = deps.now();
  await deps.drive.update(choice.fileId, buildBackup(await store.readSnapshot(), { exportedAt: now, deviceId: thisDevice() }));
  gardenChoice.set(null);
  record(now, 'ok', undefined, { lastSyncedAt: now });
}

/** Test seam: forgets a run in flight. */
export const resetService = () => {
  inFlight = null;
  syncing.set(false);
  gardenChoice.set(null);
  stockChecks.set([]);
};
