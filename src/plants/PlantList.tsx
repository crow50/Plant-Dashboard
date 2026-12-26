import { Link } from 'react-router-dom';
import { plantLabel } from '../areas/areas';
import type { Plant } from '../db/records';
import { STAGE_LABELS } from './guides';
import { useGuides } from './useGuides';

/** The Plants of one Area: the ones still growing, then removed ones. */
export default function PlantList({ plants }: { plants: readonly Plant[] }) {
  const { guideOf } = useGuides();
  const sorted = [...plants].sort(
    (a, b) => Number(Boolean(a.removedOn)) - Number(Boolean(b.removedOn)) || a.name.localeCompare(b.name),
  );
  return (
    <ul className="space-y-2">
      {sorted.map(plant => (
        <li key={plant.id}>
          <Link to={`/plants/${plant.id}`} className="card-sm flex items-center justify-between gap-3 p-3 text-white">
            <span>
              <span className="block font-medium">{plantLabel(plant)}</span>
              <span className="text-sm text-garden-300">{guideOf(plant.guideId)?.name ?? 'Retired guide'}</span>
            </span>
            <span className="badge bg-garden-700 text-garden-100">
              {plant.removedOn ? 'Removed' : STAGE_LABELS[plant.stage]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
