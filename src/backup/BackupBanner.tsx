// The Today banner for changes that have gone unbacked for a week (issue #54).
import { useEffect, useState } from 'react';
import { checkPersistence, storageProtected } from '../pwa/storage';
import { afterDismiss, bannerMessage, showBanner } from './reminder';
import { backupState, nowIso, updateBackupState } from './state';
import { useExport } from './useExport';

/** The time, refreshed while the screen stays open and when the app returns to the foreground. */
function useNow() {
  const [now, setNow] = useState(nowIso);
  useEffect(() => {
    const tick = () => setNow(nowIso());
    const timer = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

export default function BackupBanner() {
  const exporting = useExport();
  const state = backupState.useValue();
  const isProtected = storageProtected.useValue();
  useEffect(() => void checkPersistence(), []);
  const now = useNow();

  if (!showBanner(state, now)) return null;

  return (
    <div role="status" className="card space-y-2 p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-garden-100">{bannerMessage(isProtected)}</span>
        <span className="flex shrink-0 gap-2">
          <button type="button" className="btn-primary" onClick={exporting.start}>
            Export
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => updateBackupState(s => afterDismiss(s, nowIso()))}
          >
            Dismiss
          </button>
        </span>
      </div>
      {exporting.failure}
    </div>
  );
}
