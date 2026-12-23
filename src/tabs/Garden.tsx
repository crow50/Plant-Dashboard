// The Garden tab: the Garden itself, then its Areas nearest the house first.
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { effectiveZone, kindLabel, orderAreas } from '../areas/areas';
import GardenForm from '../components/GardenForm';
import { useGardenStore, useRecords } from '../db/react';
import type { Area } from '../db/records';
import type { Garden } from '../db/records';
import BackupStrip from '../setup/BackupStrip';

export default function GardenTab({ garden }: { garden: Garden }) {
  const store = useGardenStore();
  const areas = useRecords('area');
  // Today's prompt for a missing zone opens the form straight away.
  const { state } = useLocation();
  const [editing, setEditing] = useState(Boolean(state?.editGarden));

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
      <BackupStrip />
      <section className="card flex items-start justify-between gap-4 p-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">{garden.name}</h1>
          <p className="text-garden-200">Hardiness Zone {garden.hardinessZone || 'not set'}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
          Edit
        </button>
      </section>
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Areas</h2>
          <Link to="/garden/areas/new" className="btn-primary">
            Add Area
          </Link>
        </div>
        {areas.length === 0 && (
          <p className="text-sm text-garden-300">
            No Areas yet. An Area is a place where Plants live, like a bed or a windowsill.
          </p>
        )}
        {orderAreas(areas).map(({ area, children }) => (
          <div key={area.id} className="space-y-2">
            <AreaRow area={area} areas={areas} />
            {children.map(child => (
              <div key={child.id} className="ml-6">
                <AreaRow area={child} areas={areas} />
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

function AreaRow({ area, areas }: { area: Area; areas: readonly Area[] }) {
  const zone = effectiveZone(area, areas);
  return (
    <Link
      to={`/garden/areas/${area.id}`}
      className="card-sm flex items-center justify-between gap-3 p-3 text-white"
    >
      <span>
        <span className="block font-medium">{area.name}</span>
        <span className="text-sm text-garden-300">{kindLabel(area.kind)}</span>
      </span>
      {zone !== undefined && <span className="badge bg-garden-700 text-garden-100">Permaculture Zone {zone}</span>}
    </Link>
  );
}
