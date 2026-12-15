import { reloadIntoNewest, updateReady } from '../pwa/update';

export default function UpdateBanner() {
  if (!updateReady.useValue()) return null;

  return (
    <div
      role="status"
      className="card fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center justify-between gap-4 p-3"
    >
      <span>Update ready</span>
      <button type="button" className="btn-primary" onClick={() => void reloadIntoNewest()}>
        Reload
      </button>
    </div>
  );
}
