// Placeholder home until the tab bar (#64) and Areas (#67) arrive.
import { useState } from 'react';
import GardenForm from '../components/GardenForm';
import OldDataDownload from '../components/OldDataDownload';
import { useGardenStore } from '../db/react';
import type { Garden } from '../db/records';

export default function GardenHome({ garden }: { garden: Garden }) {
  const store = useGardenStore();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <main className="mx-auto max-w-md p-4">
        <GardenForm
          title="Edit your Garden"
          submitLabel="Save"
          initial={garden}
          onSave={async changes => {
            await store.updateGarden(changes);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <section className="card flex items-start justify-between gap-4 p-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">{garden.name}</h1>
          <p className="text-garden-200">Hardiness Zone {garden.hardinessZone}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
          Edit
        </button>
      </section>
      <p className="text-sm text-garden-300">Areas and Plants are not built yet.</p>
      <OldDataDownload />
    </main>
  );
}
