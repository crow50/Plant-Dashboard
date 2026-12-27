import { reloading, reloadIntoNewest } from '../pwa/update';

/** The Reload button: at once it says it is working, and it cannot be tapped twice. */
export default function ReloadButton() {
  const state = reloading.useValue();
  return (
    <button type="button" className="btn-primary shrink-0" disabled={state !== 'idle'} aria-busy={state !== 'idle'} onClick={() => void reloadIntoNewest()}>
      {state === 'idle' ? 'Reload' : 'Reloading…'}
    </button>
  );
}
