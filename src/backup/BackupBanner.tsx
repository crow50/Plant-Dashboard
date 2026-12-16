// The Today banner for changes that have gone unbacked for a week (issue #54).
import { useEffect } from 'react';
import { useGardenStore } from '../db/react';
import { checkPersistence, storageProtected } from '../pwa/storage';
import { exportBackup } from './actions';
import { afterDismiss, bannerText, showBanner } from './reminder';
import { backupState, updateBackupState } from './state';

export default function BackupBanner() {
  const store = useGardenStore();
  const state = backupState.useValue();
  const isProtected = storageProtected.useValue();
  useEffect(() => void checkPersistence(), []);

  if (!showBanner(state, new Date().toISOString())) return null;
  // Drive sync (#84) will say when it is connected, and the action becomes Sync now.
  const { message, actionLabel } = bannerText({ driveConnected: false, storageProtected: isProtected });

  return (
    <div role="status" className="card flex items-center justify-between gap-3 p-3 text-sm">
      <span className="text-garden-100">{message}</span>
      <span className="flex shrink-0 gap-2">
        <button type="button" className="btn-primary" onClick={() => void exportBackup(store).catch(console.error)}>
          {actionLabel}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => updateBackupState(s => afterDismiss(s, new Date().toISOString()))}
        >
          Dismiss
        </button>
      </span>
    </div>
  );
}
