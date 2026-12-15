// Whether the browser has promised not to clear this app's data when space runs short.
import { signal } from './signal';

/** `null` until the browser has answered. */
export const storageProtected = signal<boolean | null>(null);

export async function checkPersistence() {
  storageProtected.set((await navigator.storage?.persisted?.().catch(() => false)) ?? false);
}

export async function requestPersistence() {
  await navigator.storage?.persist?.().catch(() => false);
  await checkPersistence();
}
