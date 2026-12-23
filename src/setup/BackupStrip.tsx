// A nudge on a new Garden (issue #55): gone for good once dismissed, or once there is a backup.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { backupState } from '../backup/state';

const DISMISSED_KEY = 'plant-dashboard:backup-strip-dismissed';

export default function BackupStrip() {
  const { lastBackupAt } = backupState.useValue();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED_KEY) !== null);
  if (dismissed || lastBackupAt) return null;

  return (
    <aside className="card-sm flex items-center justify-between gap-3 p-3 text-sm">
      <Link to="/settings" className="text-garden-100 underline">
        Back up your Garden
      </Link>
      <button
        type="button"
        className="text-garden-300"
        onClick={() => {
          localStorage.setItem(DISMISSED_KEY, 'yes');
          setDismissed(true);
        }}
      >
        Not now
      </button>
    </aside>
  );
}
