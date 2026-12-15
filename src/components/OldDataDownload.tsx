// The old version's data is never read or migrated (issue #41); it can only be downloaded.
const OLD_KEY = 'plant-dashboard-v1';

export default function OldDataDownload() {
  const old = localStorage.getItem(OLD_KEY);
  if (!old) return null;

  function download() {
    const url = URL.createObjectURL(new Blob([old!], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${OLD_KEY}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button type="button" onClick={download} className="text-sm text-garden-300 underline">
      Download data from the old version
    </button>
  );
}
