import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('virtual:pwa-register', () => ({ registerSW: () => {} }));

import { INSTALL_WAIT_MS, LOOK_WAIT_MS, reloading, reloadIntoNewest, STUCK_AFTER_MS, SWITCH_WAIT_MS } from './update';

// Issue #120, and EJ on 2026-12-27: on the phone, tapping Reload did nothing until the app was force stopped.
// A fake service worker, so each way a switch can hang is tried, and each must end in a reload or a message.
class FakeWorker extends EventTarget {
  state = 'installed';
  posted: unknown[] = [];
  postMessage(message: unknown) {
    this.posted.push(message);
  }
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

let container: EventTarget;
let registration: {
  waiting: FakeWorker | null;
  installing: FakeWorker | null;
  update: ReturnType<typeof vi.fn>;
  unregister: ReturnType<typeof vi.fn>;
};
let reload: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  container = new EventTarget();
  registration = {
    waiting: null,
    installing: null,
    update: vi.fn(async () => {}),
    unregister: vi.fn(async () => true),
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: Object.assign(container, { getRegistration: async () => registration }),
  });
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  reload = vi.fn();
  Object.defineProperty(window, 'location', { configurable: true, value: { reload } });
  reloading.set('idle');
});

afterEach(() => {
  vi.useRealTimers();
});

const settle = () => vi.advanceTimersByTimeAsync(0);

describe('a version is already waiting', () => {
  it('is told to take over at once, without asking the network, and the page reloads when it has', async () => {
    registration.waiting = new FakeWorker();
    registration.update = vi.fn(() => new Promise<void>(() => {})); // a stalled connection: never answers
    void reloadIntoNewest();
    await settle();
    expect(registration.update).not.toHaveBeenCalled();
    expect(registration.waiting.posted).toEqual([{ type: 'SKIP_WAITING' }]);
    expect(reload).not.toHaveBeenCalled();
    container.dispatchEvent(new Event('controllerchange'));
    await settle();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('reloads when the worker says it is activated, even if controllerchange never comes', async () => {
    const worker = (registration.waiting = new FakeWorker());
    void reloadIntoNewest();
    await settle();
    worker.become('activating');
    await settle();
    expect(reload).not.toHaveBeenCalled();
    worker.become('activated');
    await settle();
    expect(reload).toHaveBeenCalledOnce();
    expect(registration.unregister).not.toHaveBeenCalled();
  });

  it('when it never takes over, drops the worker so the page loads from the network, and reloads: no force stop needed', async () => {
    registration.waiting = new FakeWorker();
    void reloadIntoNewest();
    await vi.advanceTimersByTimeAsync(SWITCH_WAIT_MS + 10);
    expect(registration.unregister).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('does not drop the worker while offline, since the network could not give the page back', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    registration.waiting = new FakeWorker();
    void reloadIntoNewest();
    await vi.advanceTimersByTimeAsync(SWITCH_WAIT_MS + 10);
    expect(registration.unregister).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledOnce();
  });
});

describe('nothing is waiting (the Update required screen)', () => {
  it('looks for a version, and reloads at once when there is none', async () => {
    void reloadIntoNewest();
    await settle();
    expect(registration.update).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('gives up looking after a while, so a stalled connection cannot hold the tap for ever', async () => {
    registration.update = vi.fn(() => new Promise<void>(() => {}));
    void reloadIntoNewest();
    await vi.advanceTimersByTimeAsync(LOOK_WAIT_MS - 10);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(20);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('gives up on a version that will not finish downloading', async () => {
    const downloading = new FakeWorker();
    downloading.state = 'installing';
    registration.update = vi.fn(async () => void (registration.installing = downloading));
    void reloadIntoNewest();
    await vi.advanceTimersByTimeAsync(INSTALL_WAIT_MS + 10);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('takes a version that finished downloading and switches to it', async () => {
    const downloading = new FakeWorker();
    downloading.state = 'installing';
    registration.update = vi.fn(async () => void (registration.installing = downloading));
    void reloadIntoNewest();
    await settle();
    registration.waiting = downloading;
    downloading.become('installed');
    await settle();
    expect(downloading.posted).toEqual([{ type: 'SKIP_WAITING' }]);
  });
});

describe('what the screen says while it works', () => {
  it('is working from the tap, and says it is still working when a download drags on', async () => {
    const downloading = new FakeWorker();
    downloading.state = 'installing';
    registration.update = vi.fn(async () => void (registration.installing = downloading));
    expect(reloading.get()).toBe('idle');
    void reloadIntoNewest();
    await settle();
    expect(reloading.get()).toBe('working');
    await vi.advanceTimersByTimeAsync(STUCK_AFTER_MS + 10);
    expect(reloading.get()).toBe('stuck');
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(INSTALL_WAIT_MS); // and it still ends in a reload
    expect(reload).toHaveBeenCalledOnce();
  });

  it('ignores a second tap while it works', async () => {
    registration.update = vi.fn(() => new Promise<void>(() => {}));
    void reloadIntoNewest();
    await vi.advanceTimersByTimeAsync(LOOK_WAIT_MS - 10);
    void reloadIntoNewest();
    await settle();
    expect(registration.update).toHaveBeenCalledOnce();
  });

  it('lets the owner tap again if the page is still there after the reload', async () => {
    void reloadIntoNewest();
    await settle();
    expect(reload).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(SWITCH_WAIT_MS + 10);
    expect(reloading.get()).toBe('idle');
  });
});
