// The Today banner for a Garden never backed up (issue #122), or with changes unbacked for a week
// (issue #54).
import { useEffect, useState } from 'react';
import { useRecords } from '../db/react';
import { checkPersistence, storageProtected } from '../pwa/storage';
import { afterDismiss, bannerMessage, showBanner, showNeverBackedUp } from './reminder';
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

/** Short on Today, where it sits above the walk; Settings has the whole reason (ONLY_COPY). Issue #180. */
const NEVER_BACKED_UP = 'Not backed up yet: your Garden is only on this device.';

export default function BackupBanner() {
  const exporting = useExport();
  const state = backupState.useValue();
  const isProtected = storageProtected.useValue();
  useEffect(() => void checkPersistence(), []);
  const now = useNow();
  const areas = useRecords('area');
  const supplies = useRecords('supply');
  const plants = useRecords('plant');

  const never = showNeverBackedUp(state, areas.length + supplies.length + plants.length > 0, now);
  if (!never && !showBanner(state, now)) return null;

  return (
    <div role="status" className="card space-y-2 p-3 text-sm">
      <div className="space-y-3">
        <p className="text-garden-100">{never ? NEVER_BACKED_UP : bannerMessage(isProtected)}</p>
        <div className="flex gap-2">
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
        </div>
      </div>
      {exporting.failure}
    </div>
  );
}
