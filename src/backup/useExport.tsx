// Every button that exports says so when it cannot, so nobody erases believing they have a copy.
import { useState } from 'react';
import { useGardenStore } from '../db/react';
import { exportBackup } from './actions';

export function useExport() {
  const store = useGardenStore();
  const [failed, setFailed] = useState(false);

  async function run() {
    setFailed(false);
    try {
      await exportBackup(store);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }

  return {
    start: () => void run(),
    failure: failed && (
      <p role="alert" className="text-sm text-red-300">
        Couldn't make the download. Nothing was saved.
      </p>
    ),
  };
}
