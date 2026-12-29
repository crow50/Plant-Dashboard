// The Google Drive sync card in Settings (issue #84): sign in, the state of the last sync, Sync now, Disconnect, and the
// question to answer when the Drive holds another Garden. Plain words: what it does, and what it does not.
import { format, formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { download } from '../backup/actions';
import DownloadCopy from '../backup/DownloadCopy';
import { useGardenStore } from '../db/react';
import { beginSignIn, disconnect, SyncNotSetUp } from './auth';
import { gardenChoice, keepThisGarden, syncing, syncNow, takeDriveGarden } from './service';
import { isConnected, syncState } from './state';

const SIGN_IN_PROBLEMS = {
  'not-set-up': "Sync isn't set up on this site yet.",
  unreachable: "Couldn't reach the sign-in service. Try again in a moment.",
} as const;

export default function SyncSection() {
  const store = useGardenStore();
  const state = syncState.useValue();
  const busy = syncing.useValue();
  const choice = gardenChoice.useValue();
  const [problem, setProblem] = useState<keyof typeof SIGN_IN_PROBLEMS | null>(null);
  const [confirming, setConfirming] = useState<'disconnect' | 'use-drive' | 'keep-phone' | null>(null);
  const [notEnded, setNotEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const connected = isConnected(state);
  const result = state.lastResult;

  async function signIn() {
    setProblem(null);
    try {
      await beginSignIn();
    } catch (error) {
      setProblem(error instanceof SyncNotSetUp ? 'not-set-up' : 'unreachable');
    }
  }

  async function end() {
    setConfirming(null);
    const { revoked } = await disconnect();
    setNotEnded(!revoked);
  }

  async function resolve(which: 'use-drive' | 'keep-phone') {
    setConfirming(null);
    setFailed(false);
    try {
      if (which === 'use-drive') await takeDriveGarden(store, choice!);
      else await keepThisGarden(store, choice!);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }

  return (
    <div className="card space-y-3 p-4">
      <h2 className="font-semibold text-white">Google Drive sync</h2>

      {!connected ? (
        <>
          <p className="text-sm text-garden-200">
            Keep your Garden in your own Google Drive, so a lost phone doesn't lose it and another phone can have it too. It is a hidden file that only this app can see.
          </p>
          <p className="text-sm text-garden-300">Syncing happens while the app is open.</p>
          <button type="button" className="btn-primary" onClick={() => void signIn()}>
            Sign in with Google
          </button>
          {notEnded && (
            <p className="text-sm text-amber-200">
              Disconnected here, but couldn't reach Google to end the access. You can also remove it at myaccount.google.com/permissions.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-garden-200">
            {state.lastSyncedAt ? `Last synced ${format(new Date(state.lastSyncedAt), 'PPp')} (${formatDistanceToNow(new Date(state.lastSyncedAt), { addSuffix: true })}).` : 'Signed in. Not synced yet.'}
          </p>
          {result && result.outcome !== 'ok' && (
            <p role="status" className="text-sm text-amber-200">
              {result.message}
            </p>
          )}
          {result?.outcome === 'needs-sign-in' ? (
            <button type="button" className="btn-primary" onClick={() => void signIn()}>
              Sign in again
            </button>
          ) : (
            <button type="button" className="btn-primary" disabled={busy || choice !== null} onClick={() => void syncNow(store)}>
              {busy ? 'Syncing…' : 'Sync now'}
            </button>
          )}

          {choice && (
            <div role="group" aria-label="Which Garden to keep" className="space-y-3 rounded-lg border border-amber-400/60 p-3 text-sm text-garden-100">
              <p className="font-medium">Your Drive holds a different Garden from this phone's.</p>
              <p>They are not mixed together. Choose which one to keep. Keep a copy of the other first if you want one.</p>
              <div className="flex flex-col items-start gap-1">
                <DownloadCopy>Download this phone's Garden first</DownloadCopy>
                <button type="button" className="text-sm text-garden-300 underline" onClick={() => download('plant-dashboard-drive-copy.json', choice.text)}>
                  Download the Drive's Garden first
                </button>
              </div>
              {confirming === 'use-drive' || confirming === 'keep-phone' ? (
                <div className="space-y-2">
                  <p>{confirming === 'use-drive' ? "This phone's Garden will be replaced by the one in your Drive." : "The Garden in your Drive will be replaced by this phone's."}</p>
                  <div className="flex gap-2">
                    <button type="button" className="btn-danger" onClick={() => void resolve(confirming)}>
                      Replace it
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => setConfirming(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setConfirming('use-drive')}>
                    Use the Drive's Garden
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setConfirming('keep-phone')}>
                    Keep this phone's Garden
                  </button>
                </div>
              )}
              {failed && (
                <p role="alert" className="text-amber-200">
                  That didn't work. Nothing was changed.
                </p>
              )}
            </div>
          )}

          <div className="border-t border-garden-700 pt-3">
            {confirming === 'disconnect' ? (
              <div className="space-y-2">
                <p className="text-sm text-garden-100">Syncing will stop. Your Garden stays on this phone and in your Drive.</p>
                <div className="flex gap-2">
                  <button type="button" className="btn-danger" onClick={() => void end()}>
                    Disconnect
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setConfirming(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn-secondary" onClick={() => setConfirming('disconnect')}>
                Disconnect
              </button>
            )}
          </div>
        </>
      )}

      {problem && (
        <p role="alert" className="text-sm text-amber-200">
          {SIGN_IN_PROBLEMS[problem]}
        </p>
      )}
    </div>
  );
}
