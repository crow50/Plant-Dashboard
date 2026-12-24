import { useEffect } from 'react';

export interface Toast {
  message: string;
  onUndo: () => Promise<unknown>;
}

/** A message with Undo, above the tab bar. It goes by itself after a few seconds (issue #74). */
export default function UndoToast({ toast, onClose }: { toast: Toast | undefined; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 8000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);
  if (!toast) return null;

  return (
    <div
      role="status"
      className="card fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center justify-between gap-4 p-3"
    >
      <span>{toast.message}</span>
      <button
        type="button"
        className="btn-secondary"
        onClick={() => {
          onClose();
          void toast.onUndo().catch(console.error);
        }}
      >
        Undo
      </button>
    </div>
  );
}
