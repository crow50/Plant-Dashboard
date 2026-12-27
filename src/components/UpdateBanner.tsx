import { reloading, updateReady } from '../pwa/update';
import { reloadingText } from '../pwa/reloadingText';
import ReloadButton from './ReloadButton';

export default function UpdateBanner() {
  const ready = updateReady.useValue();
  const state = reloading.useValue();
  if (!ready) return null;

  return (
    <div
      role="status"
      className="card fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center justify-between gap-4 p-3"
    >
      <span>{state === 'idle' ? 'Update ready' : reloadingText[state]}</span>
      <ReloadButton />
    </div>
  );
}
