// The Backup section of Settings (issue #54).
import { format } from 'date-fns';
import { useState } from 'react';
import { useGardenStore } from '../db/react';
import { eraseDevice } from './actions';
import DownloadCopy from './DownloadCopy';
import ImportBackup from './ImportBackup';
import { ONLY_COPY } from './reminder';
import { backupState } from './state';
import { useExport } from './useExport';

export default function BackupSection() {
  const store = useGardenStore();
  const { lastBackupAt } = backupState.useValue();
  const [confirmingErase, setConfirmingErase] = useState(false);
  const [eraseFailed, setEraseFailed] = useState(false);
  const exporting = useExport();

  async function erase() {
    setEraseFailed(false);
    try {
      await eraseDevice(store);
    } catch (error) {
      console.error(error);
      setEraseFailed(true);
    }
  }

  return (
    <div className="card space-y-4 p-4">
      <h2 className="font-semibold text-white">Backup</h2>
      <p className="text-sm text-garden-200">
        Last backed up: {lastBackupAt ? format(new Date(lastBackupAt), 'PPP') : 'never'}
      </p>
      {!lastBackupAt && <p className="text-sm text-amber-200">{ONLY_COPY}</p>}
      <button type="button" className="btn-primary" onClick={exporting.start}>
        Export
      </button>
      {exporting.failure}
      <ImportBackup />

      <div className="space-y-2 border-t border-garden-700 pt-4">
        {confirmingErase ? (
          <>
            <p className="text-sm text-garden-100">
              This erases your Garden from this device. It cannot be undone.
            </p>
            <DownloadCopy>Download a copy first</DownloadCopy>
            <div className="flex gap-2">
              <button type="button" className="btn-danger" onClick={() => void erase()}>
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
        {eraseFailed && (
          <p role="alert" className="text-sm text-red-300">
            Couldn't finish, nothing changed.
          </p>
        )}
      </div>
    </div>
  );
}
