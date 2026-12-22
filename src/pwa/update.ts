// Service worker updates. A new version applies only when the owner asks for it (issue #47).
import { registerSW } from 'virtual:pwa-register';
import { watchForUpdates } from './checks';
import { signal } from './signal';

export const updateReady = signal(false);

export function registerServiceWorker() {
  registerSW({
    onNeedRefresh: () => updateReady.set(true),
    onRegisteredSW: (_url, registration) => registration && watchForUpdates(registration),
    // The plugin would reload every tab once any one of them took the update. A tab reloads only
    // through reloadIntoNewest, so an open form elsewhere is left alone.
    onNeedReload: () => {},
  });
}

function installed(worker: ServiceWorker) {
  return new Promise<void>(resolve => {
    const check = () => worker.state !== 'installing' && resolve();
    worker.addEventListener('statechange', check);
    check();
  });
}

/**
 * Reload into the newest version there is. A plain reload would be served the old, cached app
 * again, which matters most on "Update required".
 */
export async function reloadIntoNewest() {
  const registration = await navigator.serviceWorker?.getRegistration();
  // Fails offline, which leaves whatever was already waiting.
  await registration?.update().catch(() => {});
  if (registration?.installing) await installed(registration.installing);

  const next = registration?.waiting;
  if (!next) return window.location.reload();
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
    once: true,
  });
  next.postMessage({ type: 'SKIP_WAITING' });
}
