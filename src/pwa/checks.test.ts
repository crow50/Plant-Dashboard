import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECK_EVERY_MS, watchForUpdates } from './checks';

describe('watchForUpdates', () => {
  let visibility: DocumentVisibilityState;
  const comeTo = (state: DocumentVisibilityState) => {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('checks when the app is brought back and on a timer, offline or not', async () => {
    const update = vi.fn().mockRejectedValue(new TypeError('offline'));
    watchForUpdates({ update });

    comeTo('hidden');
    expect(update).not.toHaveBeenCalled();
    comeTo('visible');
    expect(update).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS * 2);
    expect(update).toHaveBeenCalledTimes(3);
  });
});
