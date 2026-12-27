// Where Google sends the person back to (issue #84, via the Worker): finishes the sign-in, starts the first sync, and goes
// on to Settings. Works before there is a Garden too: that is how a fresh install restores from the Drive.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FullScreen from '../components/FullScreen';
import { useGardenStore } from '../db/react';
import { finishSignIn, type SignInResult } from './auth';
import { syncNow } from './service';

const PROBLEMS = {
  declined: 'Sign-in was cancelled. Nothing was changed.',
  expired: 'That sign-in took too long, or was started somewhere else. Start again from Settings.',
  failed: "Couldn't finish signing in. Try again from Settings.",
} as const;

// The sign-in is single use and the page may mount twice (StrictMode), so the one attempt is shared.
let attempt: { search: string; done: Promise<SignInResult> } | null = null;

export default function SyncCallback() {
  const store = useGardenStore();
  const navigate = useNavigate();
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);

  useEffect(() => {
    const search = window.location.search;
    if (attempt?.search !== search) attempt = { search, done: finishSignIn(search) };
    let live = true;
    void attempt.done.then(async result => {
      if (!live) return;
      if (!result.ok) return setProblem(result.reason);
      navigate('/settings', { replace: true });
      await syncNow(store);
    });
    return () => {
      live = false;
    };
  }, [navigate, store]);

  return (
    <FullScreen title="Google Drive sync">
      {problem ? (
        <>
          <p role="alert">{PROBLEMS[problem]}</p>
          <button type="button" className="btn-primary" onClick={() => navigate('/', { replace: true })}>
            Back to the app
          </button>
        </>
      ) : (
        <p role="status">Signing you in to Google Drive…</p>
      )}
    </FullScreen>
  );
}
