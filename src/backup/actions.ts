import { format } from 'date-fns';
import type { GardenStore } from '../db/store';
import { buildBackup } from './file';
import { afterBackup, INITIAL } from './reminder';
import { deviceId, updateBackupState } from './state';

function download(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Not at once: some browsers start the download after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A plain download of everything on this device. Recorded as a backup when it is started. */
export async function exportBackup(store: GardenStore) {
  const now = new Date();
  const text = buildBackup(await store.readSnapshot(), {
    exportedAt: now.toISOString(),
    deviceId: deviceId(),
  });
  download(`plant-dashboard-${format(now, 'yyyy-MM-dd')}.json`, text);
  updateBackupState(state => afterBackup(state, now.toISOString(), 'export'));
}

export async function eraseDevice(store: GardenStore) {
  await store.eraseAll();
  updateBackupState(() => INITIAL);
}
