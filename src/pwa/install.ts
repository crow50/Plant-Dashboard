// Chrome offers installation through an event that may fire before React has mounted.
import { signal } from './signal';
import { requestPersistence } from './storage';

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export const installPrompt = signal<InstallPromptEvent | null>(null);

export function watchForInstall() {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt.set(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    installPrompt.set(null);
    void requestPersistence();
  });
}

export async function install() {
  const event = installPrompt.get();
  // A prompt can be shown only once.
  installPrompt.set(null);
  await event?.prompt();
}
