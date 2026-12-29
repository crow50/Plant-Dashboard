// What this device knows about its Drive sync (issue #84). Device-local, in `localStorage` like the backup state, and never
// synced. The tokens here are the app's own (from the Worker), never Google's: Google's refresh token is only at the Worker.
import { signal } from '../pwa/signal';

const KEY = 'plant-dashboard:sync';

export type Outcome = 'ok' | 'failed' | 'needs-sign-in' | 'different-garden' | 'update-required' | 'unreadable' | 'busy';

export interface SyncResult {
  /** When it ended, ISO 8601. */
  at: string;
  outcome: Outcome;
  message?: string;
}

export interface SyncState {
  /** The app's id at the Worker, learned at sign-in. */
  clientId: string | null;
  refreshToken: string | null;
  accessToken: string | null;
  /** When the access token ends, epoch milliseconds. */
  accessExpiresAt: number;
  /** When this device last finished a sync with the Drive file, ISO 8601. The tombstone purge and compaction use it. */
  lastSyncedAt: string | null;
  lastResult: SyncResult | null;
  /** A sign-in in progress: kept here, not in the page, because the redirect back may land in another window. */
  pending: { clientId: string; verifier: string; state: string; startedAt: number } | null;
}

export const INITIAL: SyncState = {
  clientId: null,
  refreshToken: null,
  accessToken: null,
  accessExpiresAt: 0,
  lastSyncedAt: null,
  lastResult: null,
  pending: null,
};

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

/** The state from what was stored; anything unreadable is the same as nothing stored. */
export function readState(raw: string | null): SyncState {
  if (!raw) return INITIAL;
  try {
    const found = JSON.parse(raw) as Partial<SyncState>;
    const result = found.lastResult;
    const pending = found.pending;
    return {
      clientId: isText(found.clientId) ? found.clientId : null,
      refreshToken: isText(found.refreshToken) ? found.refreshToken : null,
      accessToken: isText(found.accessToken) ? found.accessToken : null,
      accessExpiresAt: typeof found.accessExpiresAt === 'number' ? found.accessExpiresAt : 0,
      lastSyncedAt: isText(found.lastSyncedAt) ? found.lastSyncedAt : null,
      lastResult: result && isText(result.at) && isText(result.outcome) ? { at: result.at, outcome: result.outcome, ...(isText(result.message) && { message: result.message }) } : null,
      pending:
        pending && isText(pending.clientId) && isText(pending.verifier) && isText(pending.state) && typeof pending.startedAt === 'number'
          ? { clientId: pending.clientId, verifier: pending.verifier, state: pending.state, startedAt: pending.startedAt }
          : null,
    };
  } catch {
    return INITIAL;
  }
}

/** Signed in: the app holds a token the Worker will renew. */
export const isConnected = (state: SyncState) => state.refreshToken !== null;

export const syncState = signal<SyncState>(readState(localStorage.getItem(KEY)));

// Another window (or the sign-in landing in the browser, not the installed app) changed it: take its value.
window.addEventListener('storage', event => {
  if (event.key === KEY) syncState.set(readState(event.newValue));
});

export function updateSyncState(change: (state: SyncState) => SyncState): SyncState {
  // Read afresh: another window may have written since this one last looked.
  const next = change(readState(localStorage.getItem(KEY)));
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (error) {
    console.warn('Could not save the sync state', error);
  }
  syncState.set(next);
  return next;
}

export const readSyncState = () => readState(localStorage.getItem(KEY));
