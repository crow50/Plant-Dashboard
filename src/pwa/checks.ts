// Looks for a new version while the app stays open (issue #120). The browser only checks on a
// page load, and an installed app resumed from recent apps loads no page.
export const CHECK_EVERY_MS = 60 * 60 * 1000;

export function watchForUpdates(registration: Pick<ServiceWorkerRegistration, 'update'>) {
  // Fails offline, and the next check tries again.
  const check = () => void registration.update().catch(() => {});

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(check, CHECK_EVERY_MS);
}
