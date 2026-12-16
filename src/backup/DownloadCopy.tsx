// "Download current data first": offered before anything that overwrites or erases this device.
import { useExport } from './useExport';

export default function DownloadCopy({ children }: { children: string }) {
  const { start, failure } = useExport();
  return (
    <>
      <button type="button" className="text-sm text-garden-300 underline" onClick={start}>
        {children}
      </button>
      {failure}
    </>
  );
}
