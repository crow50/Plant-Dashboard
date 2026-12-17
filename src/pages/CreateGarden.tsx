// The smallest way to make a Garden. Setup and onboarding (#68) replaces this screen.
import { useNavigate } from 'react-router-dom';
import ImportBackup from '../backup/ImportBackup';
import GardenForm from '../components/GardenForm';
import OldDataDownload from '../components/OldDataDownload';
import { useGardenStore } from '../db/react';
import { requestPersistence } from '../pwa/storage';

export default function CreateGarden() {
  const store = useGardenStore();
  const navigate = useNavigate();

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
        <ImportBackup />
        <OldDataDownload />
      </GardenForm>
    </main>
  );
}
