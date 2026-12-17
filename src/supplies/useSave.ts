import { useState } from 'react';

/** Runs a store command for a form, holding what went wrong for it to show. */
export function useSave() {
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(command: () => Promise<unknown>) {
    setSaving(true);
    setFailure(null);
    try {
      await command();
    } catch (error) {
      console.error(error);
      setFailure(
        (error as Error).name === 'QuotaExceededError'
          ? "Couldn't save, nothing changed. Free up space on this device first."
          : (error as Error).message || "Couldn't save, nothing changed.",
      );
    }
    setSaving(false);
  }

  return { save, saving, failure, fail: setFailure };
}
