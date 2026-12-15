import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useGardenStore, useRecords } from '../db/react';
import type { Area } from '../db/records';
import AreaForm from './AreaForm';
import { effectiveSoil, effectiveZone, kindLabel } from './areas';

/** Areas an Area may sit inside: top level, and not itself. A parent of others stays top level. */
function possibleParents(areas: readonly Area[], self?: Area) {
  if (self && areas.some(area => area.parentAreaId === self.id)) return [];
  return areas.filter(area => !area.parentAreaId && area.id !== self?.id);
}

export function NewAreaPage() {
  const store = useGardenStore();
  const areas = useRecords('area');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const parent = areas.find(area => area.id === params.get('parent'));

  return (
    <AreaForm
      title="New Area"
      submitLabel="Add Area"
      parents={possibleParents(areas)}
      initialParentId={parent && !parent.parentAreaId ? parent.id : undefined}
      onSave={async input => {
        const area = await store.createArea(input);
        navigate(`/garden/areas/${area.id}`, { replace: true });
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

export function EditAreaPage() {
  const store = useGardenStore();
  const areas = useRecords('area');
  const navigate = useNavigate();
  const { areaId } = useParams();
  const area = areas.find(a => a.id === areaId);
  if (!area) return <Navigate to="/garden" replace />;

  return (
    <AreaForm
      title="Edit Area"
      submitLabel="Save"
      initial={area}
      parents={possibleParents(areas, area)}
      onSave={async input => {
        await store.updateArea(area.id, input);
        navigate(`/garden/areas/${area.id}`, { replace: true });
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

export function AreaPage() {
  const areas = useRecords('area');
  const { areaId } = useParams();
  const area = areas.find(a => a.id === areaId);
  if (!area) return <Navigate to="/garden" replace />;

  const zone = effectiveZone(area, areas);
  const soil = effectiveSoil(area, areas);
  const parent = areas.find(a => a.id === area.parentAreaId);
  const children = areas.filter(a => a.parentAreaId === area.id);

  return (
    <div className="space-y-4">
      <Link to="/garden" className="text-sm text-garden-300">
        ← Garden
      </Link>
      <section className="card space-y-3 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white">{area.name}</h1>
            <p className="text-garden-200">
              {kindLabel(area.kind)}
              {parent && (
                <>
                  {' in '}
                  <Link to={`/garden/areas/${parent.id}`} className="underline">
                    {parent.name}
                  </Link>
                </>
              )}
            </p>
          </div>
          <Link to={`/garden/areas/${area.id}/edit`} className="btn-secondary">
            Edit
          </Link>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm text-garden-200">
          <dt>Permaculture Zone</dt>
          <dd>{zone ?? 'Not set'}</dd>
          <dt>Sheltered</dt>
          <dd>{area.sheltered ? 'Yes' : 'No'}</dd>
          {area.kind === 'container' && (
            <>
              <dt>Container</dt>
              <dd>{[area.containerSize, area.containerMaterial].filter(Boolean).join(', ') || 'Not set'}</dd>
            </>
          )}
          {soil.ph !== undefined && (
            <>
              <dt>Soil pH</dt>
              <dd>{soil.ph}</dd>
            </>
          )}
          {soil.texture && (
            <>
              <dt>Soil texture</dt>
              <dd>{soil.texture}</dd>
            </>
          )}
        </dl>
      </section>
      {!parent && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">Areas inside</h2>
          {children.map(child => (
            <Link key={child.id} to={`/garden/areas/${child.id}`} className="card-sm block p-3 text-white">
              {child.name}
            </Link>
          ))}
          <Link to={`/garden/areas/new?parent=${area.id}`} className="btn-secondary block text-center">
            Add an Area inside
          </Link>
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-white">Plants</h2>
        <p className="text-sm text-garden-300">No Plants here yet.</p>
      </section>
    </div>
  );
}
