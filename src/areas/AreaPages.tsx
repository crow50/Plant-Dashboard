import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import UndoToast, { type Toast } from '../components/UndoToast';
import LogCare from '../plants/LogCare';
import { SoilSection } from './SoilTests';
import PlantList from '../plants/PlantList';
import { useGardenStore, useRecords } from '../db/react';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import { isTopLevel, parentChoices } from '../db/nesting';
import AreaForm from './AreaForm';
import { effectiveSoil, effectiveZone, kindLabel } from './areas';
import NeighboursPanel from './NeighboursPanel';
import { pairsIn } from './neighbours';
import { useGuides } from '../plants/useGuides';
import NotFoundNotice, { NotFoundRedirect } from '../components/NotFoundNotice';
import { quietNotFound } from '../components/notFound';
import { BackLink } from '../components/BackLink';

/** Every Area, and the one named in the address (missing when the id matches none). */
function useAreaInAddress() {
  const areas = useRecords('area');
  const { areaId } = useParams();
  return { areas, area: areas.find(a => a.id === areaId) };
}

export function NewAreaPage() {
  const store = useGardenStore();
  const areas = useRecords('area');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const parentId = params.get('parent');
  const parents = parentChoices(areas);

  return (
    <AreaForm
      title="New Area"
      submitLabel="Add Area"
      parents={parents}
      initialParentId={parents.find(area => area.id === parentId)?.id}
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
  const navigate = useNavigate();
  const { areas, area } = useAreaInAddress();
  if (!area) return <NotFoundRedirect to="/garden" what="Area" />;

  return (
    <AreaForm
      title="Edit Area"
      submitLabel="Save"
      initial={area}
      parents={parentChoices(areas, area.id)}
      onSave={async input => {
        await store.updateArea(area.id, input);
        navigate(`/garden/areas/${area.id}`, { replace: true });
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

export function AreaPage() {
  const { areas, area } = useAreaInAddress();
  const store = useGardenStore();
  const allPlants = useRecords('plant');
  const [logging, setLogging] = useState(false);
  const [toast, setToast] = useState<Toast>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { save, saving, failure } = useSave();
  const navigate = useNavigate();
  const soilTests = useRecords('soilTest');
  const { guideOf } = useGuides();
  if (!area) return <NotFoundRedirect to="/garden" what="Area" />;

  const plants = allPlants.filter(p => p.areaId === area.id);
  const zone = effectiveZone(area, areas);
  const soil = effectiveSoil(area, areas);
  const parent = areas.find(a => a.id === area.parentAreaId);
  const children = areas.filter(a => a.parentAreaId === area.id);

  return (
    <div className="space-y-4">
      <NotFoundNotice />
      <BackLink to="/garden">Garden</BackLink>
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
          <dt>Heated</dt>
          <dd>{area.heated ? 'Yes' : 'No'}</dd>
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
      <NeighboursPanel
        pairs={pairsIn(plants, guideOf)}
        hidden={area.dismissedPairs}
        onHide={key => void store.setPairHidden(area.id, key, true)}
        onShowHidden={() => void store.showHiddenPairs(area.id)}
      />
      <SoilSection area={area} areas={areas} />
      {isTopLevel(area, areas) && (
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
        {plants.length === 0 && <p className="text-sm text-garden-300">No Plants here yet.</p>}
        <PlantList plants={plants} />
        <Link to={`/plants/new?area=${area.id}`} className="btn-primary block text-center">
          Add a Plant
        </Link>
        {plants.some(p => !p.removedOn) &&
          (logging ? (
            <LogCare
              target={{ areaId: area.id, name: area.name }}
              plantCount={plants.filter(p => !p.removedOn).length}
              onLogged={({ entryIds, message }) => {
                setLogging(false);
                setToast({ message, onUndo: () => store.undoLog(entryIds) });
              }}
            />
          ) : (
            <button type="button" className="btn-secondary w-full" onClick={() => setLogging(true)}>
              Log care for the whole Area
            </button>
          ))}
        <UndoToast toast={toast} onClose={() => setToast(undefined)} />
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-white">Manage</h2>
        {plants.length > 0 || children.length > 0 ? (
          <p className="text-sm text-garden-300">
            To delete this Area, first delete or move its {plants.length > 0 ? 'Plants (removed ones too)' : 'Areas inside it'}.
          </p>
        ) : confirmDelete ? (
          <div className="card-sm space-y-2 p-3">
            <p className="text-sm text-garden-100">
              This deletes {area.name}
              {soilTests.some(t => t.areaId === area.id)
                ? ` and its ${soilTests.filter(t => t.areaId === area.id).length === 1 ? 'soil test' : 'soil tests'}`
                : ''}
              . It cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-danger"
                disabled={saving}
                onClick={() =>
                  void save(async () => {
                    quietNotFound();
                    await store.deleteArea(area.id);
                    navigate('/garden', { replace: true });
                  })
                }
              >
                Yes, delete {area.name}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-danger" onClick={() => setConfirmDelete(true)}>
            Delete this Area
          </button>
        )}
        <Failure message={failure} />
      </section>
    </div>
  );
}
