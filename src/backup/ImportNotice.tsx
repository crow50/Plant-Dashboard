// What the last import did. It sits above the screens, as restoring onto an empty device replaces
// the setup screen the import began on.
import { importResult } from './state';

export default function ImportNotice() {
  const message = importResult.useValue();
  if (!message) return null;

  return (
    <div
      role="status"
      className="card fixed inset-x-4 top-16 z-50 mx-auto flex max-w-md items-center justify-between gap-4 p-3"
    >
      <span>{message}</span>
      <button type="button" className="btn-secondary" onClick={() => importResult.set(null)}>
        OK
      </button>
    </div>
  );
}
