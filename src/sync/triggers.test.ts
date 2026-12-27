import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL, updateSyncState } from './state';
import { EDIT_DEBOUNCE_MS, FOREGROUND_GAP_MS, startSyncTriggers } from './triggers';

let runs: number;
let isBusy: boolean;
let notify: () => void;
let clock: number;
let stop: () => void;

const start = () => {
  stop = startSyncTriggers({ run: () => void runs++, busy: () => isBusy, subscribe: listener => ((notify = listener), () => {}), now: () => clock });
};
const connect = () => updateSyncState(() => ({ ...INITIAL, clientId: 'c', refreshToken: 'r' }));
const visible = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  updateSyncState(() => INITIAL);
  runs = 0;
  isBusy = false;
  clock = 1_000_000;
  visible('visible');
});
afterEach(() => {
  stop?.();
  vi.useRealTimers();
});

describe('when the phone is not connected', () => {
  it('never syncs, whatever happens', () => {
    start();
    notify();
    vi.advanceTimersByTime(EDIT_DEBOUNCE_MS * 2);
    window.dispatchEvent(new Event('online'));
    clock += FOREGROUND_GAP_MS * 2;
    visible('visible');
    expect(runs).toBe(0);
  });
});

describe('when it is connected', () => {
  it('syncs on open', () => {
    connect();
    start();
    expect(runs).toBe(1);
  });

  it('syncs once, ten seconds after the last of a run of edits', () => {
    connect();
    start();
    runs = 0;
    notify();
    vi.advanceTimersByTime(EDIT_DEBOUNCE_MS - 1);
    notify(); // another edit: the wait starts again
    vi.advanceTimersByTime(EDIT_DEBOUNCE_MS - 1);
    expect(runs).toBe(0);
    vi.advanceTimersByTime(2);
    expect(runs).toBe(1);
  });

  it('does not count the changes a sync run makes itself as edits', () => {
    connect();
    start();
    runs = 0;
    isBusy = true;
    notify();
    vi.advanceTimersByTime(EDIT_DEBOUNCE_MS * 2);
    expect(runs).toBe(0);
  });

  it('syncs when the app comes back to the front, but not again within a short while', () => {
    connect();
    start();
    runs = 0;
    clock += 5_000;
    visible('hidden');
    visible('visible');
    expect(runs).toBe(0); // it synced on open five seconds ago
    clock += FOREGROUND_GAP_MS;
    visible('hidden');
    expect(runs).toBe(0); // going away is not a reason to sync
    visible('visible');
    expect(runs).toBe(1);
  });

  it('syncs when the phone comes back online', () => {
    connect();
    start();
    runs = 0;
    window.dispatchEvent(new Event('online'));
    expect(runs).toBe(1);
  });

  it('stops listening when stopped, and drops an edit wait that was under way', () => {
    connect();
    start();
    runs = 0;
    notify();
    stop();
    vi.advanceTimersByTime(EDIT_DEBOUNCE_MS * 2);
    window.dispatchEvent(new Event('online'));
    expect(runs).toBe(0);
  });

  it('stops syncing the moment the phone is disconnected', () => {
    connect();
    start();
    runs = 0;
    notify();
    updateSyncState(() => INITIAL);
    vi.advanceTimersByTime(EDIT_DEBOUNCE_MS * 2);
    expect(runs).toBe(0);
  });
});
