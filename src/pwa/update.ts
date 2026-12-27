// Service worker updates. A new version applies only when the owner asks for it (issue #47).
import { registerSW } from 'virtual:pwa-register';
import { watchForUpdates } from './checks';
import { signal } from './signal';

export const updateReady = signal(false);

/** Where a tap on Reload has got to. `stuck` is shown when it is taking long, so a tap is never met with silence. */
export type Reloading = 'idle' | 'working' | 'stuck';
export const reloading = signal<Reloading>('idle');

/** Looking for a version when none is waiting (the "Update required" screen) never waits longer than this. */
export const LOOK_WAIT_MS = 6000;
/** Nor does a new version that is still being downloaded. */
export const INSTALL_WAIT_MS = 10_000;
/** The switch to a waiting version, once it has been told to take over. */
export const SWITCH_WAIT_MS = 4000;
/** After this long the screen says it is still working and what to do. */
export const STUCK_AFTER_MS = 8000;

export function registerServiceWorker() {
  registerSW({
    onNeedRefresh: () => updateReady.set(true),
    onRegisteredSW: (_url, registration) => registration && watchForUpdates(registration),
    // The plugin would reload every tab once any one of them took the update. A tab reloads only
    // through reloadIntoNewest, so an open form elsewhere is left alone.
    onNeedReload: () => {},
  });
}

const timedOut = Symbol('timed out');
const within = <T>(work: Promise<T>, ms: number) =>
  Promise.race([work, new Promise<typeof timedOut>(resolve => setTimeout(() => resolve(timedOut), ms))]);

function installed(worker: ServiceWorker) {
  return new Promise<void>(resolve => {
    const check = () => worker.state !== 'installing' && resolve();
    worker.addEventListener('statechange', check);
    check();
  });
}

/** Tells a waiting version to take over, and waits until it has (or a few seconds, never for ever). */
async function switchTo(registration: ServiceWorkerRegistration, next: ServiceWorker) {
  const switched = new Promise<void>(resolve => {
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
    next.addEventListener('statechange', () => next.state === 'activated' && resolve());
  });
  next.postMessage({ type: 'SKIP_WAITING' });
  const result = await within(switched, SWITCH_WAIT_MS);
  // It did not take over. A page left under the old worker would load the old app again, and the owner would have
  // to force stop the app to get out of it. With no worker the page loads from the network, so that is the way out.
  if (result === timedOut && registration.waiting && navigator.onLine) await registration.unregister().catch(() => {});
}

/**
 * Reload into the newest version there is. A plain reload would be served the old, cached app
 * again, which matters most on "Update required".
 *
 * A version already waiting is applied at once, with no network: asking the server first left the tap with nothing
 * to do for as long as a stalled connection took to give up. Nothing here waits for ever, and `reloading` says
 * what is happening, so the screen can too.
 */
export async function reloadIntoNewest() {
  if (reloading.get() !== 'idle') return;
  reloading.set('working');
  const stuck = setTimeout(() => reloading.set('stuck'), STUCK_AFTER_MS);
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    let next = registration?.waiting;
    if (registration && !next) {
      // Fails offline, which leaves whatever was already waiting.
      await within(registration.update().catch(() => {}), LOOK_WAIT_MS);
      if (registration.installing) await within(installed(registration.installing), INSTALL_WAIT_MS);
      next = registration.waiting;
    }
    if (registration && next) await switchTo(registration, next);
  } catch {
    // Whatever went wrong, reloading is still the best thing left to do.
  }
  clearTimeout(stuck);
  window.location.reload();
  // If the page is still here a few seconds later the reload did not happen: let the owner tap again.
  setTimeout(() => reloading.set('idle'), SWITCH_WAIT_MS);
}
