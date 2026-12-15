// The smallest way to make a Garden. Setup and onboarding (#68) replaces this screen.
import GardenForm from '../components/GardenForm';
import OldDataDownload from '../components/OldDataDownload';
import { useGardenStore } from '../db/react';

export default function CreateGarden() {
  const store = useGardenStore();

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <GardenForm
        title="Set up your Garden"
        submitLabel="Create Garden"
        initial={{ name: 'My Garden', hardinessZone: '' }}
        onSave={garden => store.createGarden(garden)}
      >
        <OldDataDownload />
      </GardenForm>
    </main>
  );
}
