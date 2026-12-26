import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useGardenStore, useRecords } from '../db/react';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import CustomGuideForm from './CustomGuideForm';
import type { GuideContent } from '../guides/schema';
import { copyContent, guideById } from './guides';
import { NotFoundRedirect } from '../components/NotFoundNotice';
import { quietNotFound } from '../components/notFound';
import { BackLink } from '../components/BackLink';

export function NewCustomGuidePage() {
  const store = useGardenStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const copy = params.get('copy') ? copyContent(params.get('copy')!) : undefined;
  // From the Plant picker: a name typed there, and on to adding the Plant once the guide is saved.
  const quick = params.get('quick') === '1';
  const typed = params.get('name')?.trim();
  const area = params.get('area') ?? '';

  return (
    <CustomGuideForm
      title={copy ? `Your copy of ${copy.content.name}` : 'New Plant Guide'}
      submitLabel="Save guide"
      initial={copy ? { ...copy.content, name: `${copy.content.name} (mine)` } : typed ? ({ name: typed } as GuideContent) : undefined}
      quick={quick && !copy}
      note={
        copy
          ? "This is your own copy. It does not follow later changes to the original, and nobody has reviewed your edits."
          : quick
            ? 'Your own plant. Its facts are yours: nobody has reviewed them. Only you see it.'
            : 'A guide of your own, for something the built-in guides do not cover. Only you see it.'
      }
      onSave={async content => {
        const guide = await store.createCustomGuide(
          content,
          copy && params.get('copy') ? { guideId: params.get('copy')!, revision: copy.revision } : undefined,
        );
        navigate(
          quick && !copy
            ? `/plants/new?guide=${guide.id}${area ? `&area=${encodeURIComponent(area)}` : ''}`
            : `/guides/${guide.id}`,
          { replace: true },
        );
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

export function CustomGuidePage() {
  const { guideId } = useParams();
  const guide = useRecords('customPlantGuide').find(g => g.id === guideId);
  if (!guide) return <NotFoundRedirect to="/garden" what="Plant Guide" />;
  return <CustomGuideDetail key={guide.id} guide={guide} />;
}

function CustomGuideDetail({ guide }: { guide: ReturnType<typeof useRecords<'customPlantGuide'>>[number] }) {
  const store = useGardenStore();
  const navigate = useNavigate();
  const plants = useRecords('plant');
  const using = plants.filter(p => p.guideId === guide.id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { save, saving, failure } = useSave();

  if (editing) {
    return (
      <CustomGuideForm
        title="Edit guide"
        submitLabel="Save"
        initial={guide.content}
        onSave={async content => {
          await store.updateCustomGuide(guide.id, content);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  const copiedFrom = guide.copiedFrom && guideById(guide.copiedFrom.guideId);
  return (
    <div className="space-y-4">
      <BackLink to="/garden">Garden</BackLink>
      <section className="card space-y-2 p-6">
        <h1 className="text-2xl font-semibold text-white">{guide.content.name}</h1>
        <p className="text-garden-200">
          Your own Plant Guide{guide.archived && ' (archived: hidden when adding a Plant)'}
          {copiedFrom && `. Copied from ${copiedFrom.name}, revision ${guide.copiedFrom!.revision}.`}
        </p>
        <p className="text-sm text-garden-300">
          {using.length === 0 ? 'No Plants use it.' : `${using.length} Plant${using.length === 1 ? '' : 's'} use it.`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link to={`/plants/new?guide=${guide.id}`} className="btn-primary">
            Add a Plant
          </Link>
          <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={saving}
            onClick={() => void save(() => store.archiveCustomGuide(guide.id, !guide.archived))}
          >
            {guide.archived ? 'Unarchive' : 'Archive'}
          </button>
          {using.length === 0 && (
            <button type="button" className="btn-danger" onClick={() => setConfirmDelete(c => !c)}>
              Delete
            </button>
          )}
        </div>
        {using.length > 0 && <p className="text-xs text-garden-300">A guide a Plant uses, even a removed one, can only be archived.</p>}
        {confirmDelete && (
          <button
            type="button"
            className="btn-danger"
            disabled={saving}
            onClick={() =>
              void save(async () => {
                quietNotFound();
                await store.deleteCustomGuide(guide.id);
                navigate('/garden', { replace: true });
              })
            }
          >
            Yes, delete {guide.content.name}
          </button>
        )}
        <Failure message={failure} />
      </section>
      {using.length > 0 && (
        <section className="space-y-1">
          <h2 className="text-lg font-semibold text-white">Plants</h2>
          {using.map(p => (
            <Link key={p.id} to={`/plants/${p.id}`} className="card-sm block p-3 text-white">
              {p.name}
              {p.removedOn && ' (removed)'}
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
