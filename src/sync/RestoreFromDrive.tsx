// On a fresh install: get the Garden back from the Google Drive (issue #84). Signing in is all it takes: the first sync of an
// empty phone takes the Garden from the Drive without asking.
import { useState } from 'react';
import { beginSignIn, SyncNotSetUp } from './auth';

export default function RestoreFromDrive() {
  const [problem, setProblem] = useState<string | null>(null);
  async function start() {
    setProblem(null);
    try {
      await beginSignIn();
    } catch (error) {
      setProblem(error instanceof SyncNotSetUp ? "Sync isn't set up on this site yet." : "Couldn't reach the sign-in service. Try again in a moment.");
    }
  }
  return (
    <div className="space-y-2">
      <button type="button" className="btn-secondary w-full" onClick={() => void start()}>
        Restore from Google Drive
      </button>
      {problem && (
        <p role="alert" className="text-sm text-amber-200">
          {problem}
        </p>
      )}
    </div>
  );
}
