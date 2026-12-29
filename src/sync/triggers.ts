// When a sync runs (issue #84, the design in #48): on open, a few seconds after an edit, on return to the app, and on
// coming back online. Only while the app is open: it never claims to sync in the background, and does not.
import { isConnected, readSyncState } from './state';

/** After an edit, and only once the owner has stopped for this long. */
export const EDIT_DEBOUNCE_MS = 10_000;
/** Coming back to the app does not sync again if it just did. */
export const FOREGROUND_GAP_MS = 30_000;

export interface Triggers {
  /** Runs a sync. */
  run: () => void;
  /** Whether a run is under way: the edits a run makes itself are not new edits. */
  busy: () => boolean;
  /** Calls the listener after every change to the store. */
  subscribe: (listener: () => void) => () => void;
  now?: () => number;
}

export function startSyncTriggers({ run, busy, subscribe, now = Date.now }: Triggers): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastRun = Number.NEGATIVE_INFINITY;
  const go = () => {
    if (!isConnected(readSyncState())) return;
    lastRun = now();
    run();
  };

  const onEdit = () => {
    if (busy() || !isConnected(readSyncState())) return;
    clearTimeout(timer);
    timer = setTimeout(go, EDIT_DEBOUNCE_MS);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible' && now() - lastRun > FOREGROUND_GAP_MS) go();
  };
  const onOnline = () => go();

  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  const unsubscribe = subscribe(onEdit);
  go(); // on open

  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
    unsubscribe();
  };
}
