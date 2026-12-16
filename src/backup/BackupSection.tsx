// The Backup section of Settings (issue #54).
import { format } from 'date-fns';
import { useState } from 'react';
import { useGardenStore } from '../db/react';
import { eraseDevice, exportBackup } from './actions';
import ImportBackup from './ImportBackup';
import { backupState } from './state';

export default function BackupSection() {
  const store = useGardenStore();
  const { lastBackupAt } = backupState.useValue();
  const [confirmingErase, setConfirmingErase] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run(action: () => Promise<void>) {
    setFailed(false);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }

  return (
    <div className="card space-y-4 p-4">
      <h2 className="font-semibold text-white">Backup</h2>
      <p className="text-sm text-garden-200">
        Last backed up: {lastBackupAt ? format(new Date(lastBackupAt), 'PPP') : 'never'}
      </p>
      <button type="button" className="btn-primary" onClick={() => void run(() => exportBackup(store))}>
        Export
      </button>
      <ImportBackup />
      {failed && (
        <p role="alert" className="text-sm text-red-300">
          Couldn't finish, nothing changed.
        </p>
      )}

      <div className="space-y-2 border-t border-garden-700 pt-4">
        {confirmingErase ? (
          <>
            <p className="text-sm text-garden-100">
              This erases your Garden from this device. It cannot be undone.
            </p>
            <button type="button" className="text-sm text-garden-300 underline" onClick={() => void run(() => exportBackup(store))}>
              Download a copy first
            </button>
            <div className="flex gap-2">
              <button type="button" className="btn-danger" onClick={() => void run(() => eraseDevice(store))}>
                Erase everything
              </button>
              <button type="button" className="btn-secondary" onClick={() => setConfirmingErase(false)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn-danger" onClick={() => setConfirmingErase(true)}>
            Erase this device's data
          </button>
        )}
      </div>
    </div>
  );
}
