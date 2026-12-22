// The smallest way to make a Garden. Setup and onboarding (#68) replaces this screen.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ImportBackup from '../backup/ImportBackup';
import GardenForm from '../components/GardenForm';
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
    <main className="min-h-screen flex items-center justify-center p-4">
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
        <button type="button" className="btn-secondary w-full" disabled={skipping} onClick={() => void skip()}>
          Skip for now
        </button>
        {skipFailed && (
          <p role="alert" className="text-sm text-red-300">
            Couldn't save, nothing changed.
          </p>
        )}
        <ImportBackup />
        <OldDataDownload />
      </GardenForm>
    </main>
  );
}
