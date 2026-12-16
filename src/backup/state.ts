// The device-local backup state (issue #54), kept in `localStorage` and never synced.
import { signal } from '../pwa/signal';
import { readState, type BackupState } from './reminder';

const KEY = 'plant-dashboard:backup';
const DEVICE_KEY = 'plant-dashboard:device-id';

export const backupState = signal<BackupState>(readState(localStorage.getItem(KEY)));

// Another tab changed it: take its value rather than overwrite it later.
window.addEventListener('storage', event => {
  if (event.key === KEY) backupState.set(readState(event.newValue));
});

export function updateBackupState(change: (state: BackupState) => BackupState) {
  // Read afresh: another tab may have written since this one last looked.
  const next = change(readState(localStorage.getItem(KEY)));
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (error) {
    console.warn('Could not save the backup state', error);
  }
  backupState.set(next);
}

/** The line reporting the last import. Outside the screens, as a restore replaces the one it began on. */
export const importResult = signal<string | null>(null);

export const nowIso = () => new Date().toISOString();

/** Names this device in the files it writes. */
export function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}
