// Every button that exports says so when it cannot, so nobody erases believing they have a copy.
// A download that started may still have saved nothing (issue #137), so the owner is asked whether the
// file is there, and only a yes records a backup.
import { useEffect, useRef, useState } from 'react';
import { useGardenStore } from '../db/react';
import { exportBackup } from './actions';
import { afterExport } from './reminder';
import { updateBackupState } from './state';

type Outcome =
  | { kind: 'failed' }
  | { kind: 'ask'; fileName: string; exportedAt: string }
  | { kind: 'missing' };

export function useExport() {
  const store = useGardenStore();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const changed = useRef(false);
  const unsubscribe = useRef<() => void>(undefined);
  useEffect(() => () => unsubscribe.current?.(), []);

  async function run() {
    setOutcome(null);
    unsubscribe.current?.();
    try {
      const file = await exportBackup(store);
      changed.current = false;
      unsubscribe.current = store.subscribe(() => {
        changed.current = true;
      });
      setOutcome({ kind: 'ask', ...file });
    } catch (error) {
      console.error(error);
      setOutcome({ kind: 'failed' });
    }
  }

  function answer(saved: boolean, exportedAt: string) {
    if (saved) updateBackupState(state => afterExport(state, exportedAt, changed.current));
    unsubscribe.current?.();
    setOutcome(saved ? null : { kind: 'missing' });
  }

  return {
    start: () => void run(),
    result: outcome && (
      <>
        {outcome.kind === 'failed' && (
          <p role="alert" className="text-sm text-red-300">
            Couldn't make the download. Nothing was saved.
          </p>
        )}
        {outcome.kind === 'ask' && (
          <div className="space-y-2 text-sm">
            <p className="text-garden-100">
              Check your Downloads for {outcome.fileName}. Is it there?
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={() => answer(true, outcome.exportedAt)}>
                Yes, it's there
              </button>
              <button type="button" className="btn-secondary" onClick={() => answer(false, outcome.exportedAt)}>
                No
              </button>
            </div>
          </div>
        )}
        {outcome.kind === 'missing' && (
          <p role="alert" className="text-sm text-amber-200">
            Not recorded as a backup. Check that your browser allows downloads, then Export again.
          </p>
        )}
      </>
    ),
  };
}
