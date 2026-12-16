// "Download current data first": offered before anything that overwrites or erases this device.
import { useGardenStore } from '../db/react';
import { exportBackup } from './actions';

export default function DownloadCopy({ children }: { children: string }) {
  const store = useGardenStore();
  return (
    <button
      type="button"
      className="text-sm text-garden-300 underline"
      onClick={() => void exportBackup(store).catch(console.error)}
    >
      {children}
    </button>
  );
}
