// The first screen: a new Garden first, then getting an earlier one back. The fuller setup flow
// (#68) replaces the form.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ImportBackup from '../backup/ImportBackup';
import GardenForm from '../components/GardenForm';
import LeftoverData from '../components/LeftoverData';
import OldDataDownload from '../components/OldDataDownload';
import { useGardenStore } from '../db/react';
import { requestPersistence } from '../pwa/storage';

export default function CreateGarden() {
  const store = useGardenStore();
  const navigate = useNavigate();
  const [skipping, setSkipping] = useState(false);
  const [skipFailed, setSkipFailed] = useState(false);

  /** A Garden with no zone yet, which Today then asks for. */
  async function skip() {
    setSkipping(true);
    setSkipFailed(false);
    try {
      await store.createGarden({ name: 'My Garden', hardinessZone: '' });
      navigate('/', { replace: true });
      void requestPersistence();
    } catch (error) {
      console.error(error);
      setSkipFailed(true);
      setSkipping(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-5 px-4 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <header className="flex flex-col items-center gap-2 text-center">
        <img src="/icon.svg" alt="" width="72" height="72" className="rounded-2xl shadow-lg" />
        <p className="text-2xl font-bold text-white">Plant Dashboard</p>
        <p className="text-sm text-garden-200">Keep track of everything you grow and care for.</p>
      </header>
      <LeftoverData />
      <GardenForm
        title="Set up your Garden"
        submitLabel="Create Garden"
        initial={{ name: 'My Garden', hardinessZone: '' }}
        onSave={async garden => {
          await store.createGarden(garden);
          navigate('/garden', { replace: true });
          // Not awaited: some browsers ask the owner, and the Garden is already saved.
          void requestPersistence();
        }}
      >
        <button
          type="button"
          className="block w-full py-1 text-sm text-garden-300 underline"
          disabled={skipping}
          onClick={() => void skip()}
        >
          Skip for now
        </button>
        {skipFailed && (
          <p role="alert" className="text-sm text-red-300">
            Couldn't save, nothing changed.
          </p>
        )}
      </GardenForm>
      {/* Restore from Drive (#84) goes here too, above the file. */}
      <section className="space-y-3 border-t border-garden-700 pt-5">
        <h2 className="text-lg font-semibold text-white">I already have a Garden</h2>
        <p className="text-sm text-garden-200">
          Restore it from a backup: a plant-dashboard file made by Export, usually in Downloads.
        </p>
        <ImportBackup label="Restore from a backup file" />
      </section>
      <OldDataDownload />
    </main>
  );
}
