// The Garden tab. Areas (#67) will list here.
import { useState } from 'react';
import GardenForm from '../components/GardenForm';
import { useGardenStore } from '../db/react';
import type { Garden } from '../db/records';

export default function GardenTab({ garden }: { garden: Garden }) {
  const store = useGardenStore();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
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
    );
  }

  return (
    <div className="space-y-4">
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
    </div>
  );
}
