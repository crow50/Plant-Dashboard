import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { containerText, orderAreas, shelteredFor, soilFor } from '../areas/areas';
import UndoToast, { type Toast } from '../components/UndoToast';
import { useGardenStore, usePlantLog, useRecentLog, useRecords } from '../db/react';
import FeedHint from '../feeding/FeedHint';
import { suggestFeed } from '../feeding/suggest';
import { REMOVAL_REASONS, type Area, type Recurrence, type LogEntry, type LogKind, type Plant, type RemovalReason, type Stage, type TaskKind } from '../db/records';
import { LAYERS, STAGES } from '../guides/constants';
import Toxicity from '../guides/Toxicity';
import { toLocalDate } from '../scheduling/dates';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import LogCare, { type Logged } from './LogCare';
import { CARE_LABELS, everyText, KIND_LABELS, plantingText, retiredGuideById, seasonText, spacingText, STAGE_LABELS, words, type GuideView } from './guides';
import { useGrowing } from './GrowingFields';
import { useGuides } from './useGuides';
import { pairsIn } from '../areas/neighbours';
import { latestTest } from '../db/soilPlanners';
import { PhBar } from './FitCheck';
import { NotFoundRedirect } from '../components/NotFoundNotice';
import { quietNotFound } from '../components/notFound';
import { BackLink } from '../components/BackLink';

const day = (date: string) => format(parseISO(date), 'PP');
const REASON_LABELS: Record<RemovalReason, string> = {
  died: 'It died',
  finished: 'Its season is over',
  moved: 'I moved it out of the Garden',
  other: 'Another reason',
};

export default function PlantPage() {
  const { plantId } = useParams();
  const plant = useRecords('plant').find(p => p.id === plantId);
  if (!plant) return <NotFoundRedirect to="/garden" what="Plant" />;
  return <PlantDetail key={plant.id} plant={plant} />;
}

function PlantDetail({ plant }: { plant: Plant }) {
  const store = useGardenStore();
  const navigate = useNavigate();
  const areas = useRecords('area');
  const tasks = useRecords('task').filter(t => t.plantId === plant.id && t.status === 'open');
  const { guideOf } = useGuides();
  const guide = guideOf(plant.guideId);
  const area = areas.find(a => a.id === plant.areaId);
  const { save, saving, failure } = useSave();
  const [panel, setPanel] = useState<'edit' | 'remove' | 'delete'>();
  const [logging, setLogging] = useState<LogKind>();
  const [toast, setToast] = useState<Toast>();
  const [endsPlant, setEndsPlant] = useState(false);
  const log = usePlantLog(plant.id);
  const today = toLocalDate(new Date());
  const supplies = useRecords('supply');
  const recent = useRecentLog(today);
  const suggestion = guide && !plant.removedOn ? suggestFeed({ plant, guide, supplies, entries: recent, today }) : null;

  const logged = ({ entryIds, message, endsPlant: ends }: Logged) => {
    setLogging(undefined);
    setEndsPlant(Boolean(ends));
    setToast({ message, onUndo: () => store.undoLog(entryIds) });
  };
  /** Done today, from a Task's own button. */
  const complete = (kind: TaskKind) =>
    void save(async () => {
      const entryId = await store.logCare(plant.id, { kind, date: today }, guide?.tasks ?? {});
      setToast({ message: `${CARE_LABELS[kind]}: ${plant.name}.`, onUndo: () => store.undoLog([entryId]) });
    });
  const toggle = (next: typeof panel) => setPanel(current => (current === next ? undefined : next));
  const layer = plant.layer ?? guide?.layer;

  return (
    <div className="space-y-4">
      <BackLink to={area ? `/garden/areas/${area.id}` : '/garden'}>{area?.name ?? 'Garden'}</BackLink>
      <section className="card space-y-2 p-6">
        <h1 className="text-2xl font-semibold text-white">{plant.name}</h1>
        <p className="text-garden-200">
          {guide?.name ?? 'Plant Guide no longer available'}
          {area && ` · in ${area.name}`}
        </p>
        {plant.container && <p className="text-garden-200">Grown in a container: {containerText(plant)}</p>}
        {plant.removedOn ? (
          <p className="text-sm text-amber-200">
            Removed {day(plant.removedOn)}
            {plant.removalReason && ` (${REASON_LABELS[plant.removalReason].toLowerCase()})`}.
          </p>
        ) : (
          <div className="flex items-center gap-3">
            <label htmlFor="stage" className="text-sm text-garden-200">
              Stage
            </label>
            <select
              id="stage"
              className="select w-auto"
              value={plant.stage}
              disabled={saving || !guide}
              onChange={e => void save(() => store.setPlantStage(plant.id, e.target.value as Stage, guide?.tasks ?? {}))}
            >
              {STAGES.map(s => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="text-sm text-garden-300">Added {day(plant.addedOn)}.</p>
        <Failure message={failure} />
      </section>

      {!plant.removedOn && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">Coming up</h2>
          {tasks.length === 0 && <p className="text-sm text-garden-300">No Tasks for this Stage.</p>}
          <ul className="space-y-1 text-sm text-garden-100">
            {[...tasks]
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
              .map(t => (
                <li key={t.id} className="card-sm flex items-center justify-between gap-3 p-3">
                  <span>
                    <span className="block">{KIND_LABELS[t.kind]}</span>
                    {t.kind === 'feed' && <FeedHint suggestion={suggestion} />}
                    <span className="text-garden-300">
                      {t.dueDate < today ? `Overdue since ${day(t.dueDate)}` : t.dueDate === today ? 'Due today' : `Due ${day(t.dueDate)}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={saving}
                    aria-label={`Mark ${KIND_LABELS[t.kind].toLowerCase()} done today`}
                    onClick={() => (t.kind === 'feed' ? setLogging('feed') : complete(t.kind))}
                  >
                    Done
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {!plant.removedOn && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">Care</h2>
          {logging === undefined ? (
            <button type="button" className="btn-primary" onClick={() => setLogging('water')}>
              Log care
            </button>
          ) : (
            <LogCare
              key={logging}
              target={{ plantId: plant.id, name: plant.name }}
              guide={guide}
              initialKind={logging}
              defaults={
                logging === 'feed' && suggestion
                  ? { supplyId: suggestion.supply?.id ?? '', amount: suggestion.amount?.amount, unit: suggestion.amount?.unit }
                  : undefined
              }
              onLogged={logged}
            />
          )}
          {endsPlant && (
            <div className="card-sm space-y-2 p-3 text-sm text-garden-100">
              <p>Harvesting this part usually ends the Plant. Remove it from the Garden?</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEndsPlant(false);
                    setPanel('remove');
                  }}
                >
                  Remove it
                </button>
                <button type="button" className="btn-secondary" onClick={() => setEndsPlant(false)}>
                  Keep it
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      <History plant={plant} entries={log} onUndo={ids => save(() => store.undoLog(ids))} onDismiss={id => save(() => store.dismissShortfall(id))} />

      {area && <WhereItGrows plant={plant} area={area} areas={areas} />}
      {area && guide && <NeighboursAndSoil guide={guide} area={area} areas={areas} />}
      {guide ? <GuideFacts guide={guide} layer={layer} /> : <MissingGuide id={plant.guideId} />}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-white">Manage</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => toggle('edit')}>
            Edit
          </button>
          {plant.removedOn ? (
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={() => void save(() => store.restorePlant(plant.id, guide?.tasks ?? {}))}
            >
              Put back in the Garden
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => toggle('remove')}>
              Remove
            </button>
          )}
          <button type="button" className="btn-danger" onClick={() => toggle('delete')}>
            Delete
          </button>
        </div>
        {panel === 'edit' && <EditPanel plant={plant} guide={guide} onDone={() => setPanel(undefined)} />}
        {panel === 'remove' && <RemovePanel plant={plant} onDone={() => setPanel(undefined)} />}
        {panel === 'delete' && (
          <div className="card-sm space-y-2 p-3 text-sm text-garden-100">
            <p>
              Delete is for a Plant added by mistake. It erases the Plant, its Tasks and its care history. To
              keep the history, use Remove.
            </p>
            <button
              type="button"
              className="btn-danger"
              disabled={saving}
              onClick={() =>
                void save(async () => {
                  quietNotFound();
                  await store.deletePlant(plant.id);
                  navigate(area ? `/garden/areas/${area.id}` : '/garden', { replace: true });
                })
              }
            >
              Delete {plant.name}
            </button>
          </div>
        )}
      </section>
      <UndoToast toast={toast} onClose={() => setToast(undefined)} />
    </div>
  );
}

function History({
  entries,
  onUndo,
  onDismiss,
}: {
  plant: Plant;
  entries: LogEntry[];
  onUndo: (ids: string[]) => Promise<unknown>;
  onDismiss: (id: string) => Promise<unknown>;
}) {
  const supplies = useRecords('supply');
  if (entries.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-white">History</h2>
      <ul className="space-y-1 text-sm text-garden-100">
        {entries.slice(0, 20).map(entry => (
          <li key={entry.id} className="card-sm flex items-center justify-between gap-3 p-3">
            <span>
              <span className="block">
                {CARE_LABELS[entry.kind]}
                {entry.part && `: ${entry.part}`}
                {entry.amount !== undefined && ` ${entry.amount} ${entry.unit ?? ''}`.trimEnd()}
                {entry.source === 'rain' && ' (rain)'}
              </span>
              {entry.drawn && (
                <span className="block text-garden-300">
                  Drew {entry.drawn.amount} {entry.drawn.unit} from {supplies.find(s => s.id === entry.supplyId)?.name ?? 'a Supply that is gone'}
                </span>
              )}
              {entry.shortfall && !entry.shortfallDismissed && (
                <span className="block text-amber-200">
                  The Shed was {entry.shortfall} short.{' '}
                  <button type="button" className="underline" onClick={() => void onDismiss(entry.id)}>
                    Dismiss
                  </button>
                </span>
              )}
              <span className="text-garden-300">
                {day(entry.date)}
                {entry.note && ` · ${entry.note}`}
              </span>
            </span>
            <button
              type="button"
              className="btn-secondary"
              aria-label={`Remove the ${CARE_LABELS[entry.kind].toLowerCase()} entry from ${day(entry.date)}`}
              onClick={() => void onUndo([entry.id])}
            >
              Undo
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Who grows well or badly beside this Plant, in its Area, and its pH range against the Area's latest Soil Test (issue #82). */
function NeighboursAndSoil({ guide, area, areas }: { guide: GuideView; area: Area; areas: readonly Area[] }) {
  const { guideOf } = useGuides();
  const inArea = useRecords('plant').filter(p => p.areaId === area.id);
  const test = latestTest(useRecords('soilTest'), area, areas)?.test;
  const pairs = pairsIn(inArea, guideOf).filter(p => p.guides.some(g => g.id === guide.id));
  const other = (pair: (typeof pairs)[number]) => pair.guides.find(g => g.id !== guide.id)!;
  const good = pairs.filter(p => p.kind === 'good');
  const bad = pairs.filter(p => p.kind === 'bad');
  return (
    <section className="card space-y-3 p-4" aria-label="Neighbours and soil">
      <h2 className="text-lg font-semibold text-white">Neighbours and soil</h2>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <h3 className="mb-1 text-xs uppercase text-garden-300">Pairs well</h3>
          {good.map(p => (
            <p key={p.key} className="text-emerald-200">
              {other(p).name}
            </p>
          ))}
          {good.length === 0 && <p className="text-garden-400">None here</p>}
        </div>
        <div>
          <h3 className="mb-1 text-xs uppercase text-garden-300">Clashes</h3>
          {bad.map(p => (
            <p key={p.key} className={area.dismissedPairs.includes(p.key) ? 'text-garden-400 line-through' : 'text-red-200'}>
              {other(p).name}
            </p>
          ))}
          {bad.length === 0 && <p className="text-garden-400">None here</p>}
        </div>
      </div>
      <PhBar guide={guide} ph={test?.ph} from={test ? `${area.name}'s latest soil test (${test.date})` : undefined} />
    </section>
  );
}

/** Rain and soil for this Plant: its container's say first, then the Area's (issue #203). */
function WhereItGrows({ plant, area, areas }: { plant: Plant; area: Area; areas: readonly Area[] }) {
  const container = plant.container;
  const soil = soilFor(plant, area, areas);
  const rainFrom = container?.sheltered !== undefined ? 'its container' : area.name;
  const fromContainer = (own: unknown) => (container && own !== undefined && own !== '' ? 'its container' : area.name);
  const rows: [string, string][] = [
    ['Grown', container ? `In a container${containerText(plant) !== 'in a container' ? `: ${containerText(plant)}` : ''}` : 'In the ground'],
    ['Rain', `${shelteredFor(plant, area) ? 'Does not reach it' : 'Reaches it'} (from ${rainFrom})`],
    ...(soil.ph !== undefined ? ([['Soil pH', `${soil.ph} (from ${fromContainer(container?.ph)})`]] as [string, string][]) : []),
    ...(soil.texture ? ([['Soil texture', `${soil.texture} (from ${fromContainer(container?.texture)})`]] as [string, string][]) : []),
  ];
  return (
    <section className="card space-y-2 p-4">
      <h2 className="text-lg font-semibold text-white">Where it grows</h2>
      <dl className="grid grid-cols-2 gap-2 text-sm text-garden-200">
        {rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function MissingGuide({ id }: { id: string }) {
  const retired = retiredGuideById(id);
  return (
    <p className="card-sm p-3 text-sm text-garden-200">
      This Plant's guide has been retired
      {retired?.retired.reason && `: ${retired.retired.reason}`}. Its care history is kept.
    </p>
  );
}

function stamp(guide: GuideView, section: 'core' | 'feeding' | 'companions') {
  if (guide.custom) return 'Your own guide';
  const s = guide.reviews[section];
  return s ? `Reviewed by ${s.by} on ${day(s.on)}` : 'Not reviewed yet';
}

function GuideFacts({ guide, layer }: { guide: GuideView; layer?: string }) {
  const facts: [string, string | undefined][] = [
    ['Lifecycle', words(guide.lifecycle)],
    ['Layer', layer && words(layer)],
    ['Sun', guide.sun && words(guide.sun)],
    ['Soil pH', guide.soilPh && `${guide.soilPh.min} to ${guide.soilPh.max}`],
    ['Spacing', guide.spacing !== undefined ? spacingText(guide.spacing) : undefined],
    ['Days to maturity', guide.daysToMaturity && `${guide.daysToMaturity.min} to ${guide.daysToMaturity.max}`],
    ['Hardiness Zones', guide.zones && `${guide.zones.min} to ${guide.zones.max}`],
    ['Lowest temperature', guide.minTempF !== undefined ? `${guide.minTempF}°F` : undefined],
  ];
  return (
    <>
      <section className="card space-y-2 p-4">
        <h2 className="text-lg font-semibold text-white">About this plant</h2>
        <p className="text-xs text-garden-300">Facts: {stamp(guide, 'core')}.</p>
        {guide.description && <p className="text-sm text-garden-100">{guide.description}</p>}
        <dl className="grid grid-cols-2 gap-2 text-sm text-garden-200">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt>{term}</dt>
              <dd>{value ?? 'Not set'}</dd>
            </div>
          ))}
        </dl>
        {guide.careNotes && <p className="text-sm text-garden-100">{guide.careNotes}</p>}
      </section>
      {guide.advisory && (
        <section className="card-sm space-y-1 p-3 text-sm text-garden-100">
          <h2 className="font-semibold text-white">Good to know</h2>
          <p>{guide.advisory}</p>
        </section>
      )}
      <Toxicity toxicity={guide.toxicity} />
      {guide.plantingWindows && guide.plantingWindows.length > 0 && (
        <section className="space-y-1 text-sm text-garden-200">
          <h2 className="text-lg font-semibold text-white">How to start it</h2>
          <ul className="list-disc pl-5">
            {guide.plantingWindows.map((window, i) => (
              <li key={i}>
                {plantingText(window)} (Zones {window.zones.min} to {window.zones.max})
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-1 text-sm text-garden-200">
        <h2 className="text-lg font-semibold text-white">Care schedule</h2>
        <ul className="list-disc pl-5">
          {(Object.entries(guide.tasks) as [keyof typeof KIND_LABELS, Recurrence][]).map(([kind, r]) => (
            <li key={kind}>
              {KIND_LABELS[kind]} {everyText(r.everyDays)}{seasonText(r.window)}
            </li>
          ))}
        </ul>
        <p className="text-xs text-garden-300">Feeding: {stamp(guide, 'feeding')}. Companions: {stamp(guide, 'companions')}.</p>
      </section>
    </>
  );
}

function EditPanel({ plant, guide, onDone }: { plant: Plant; guide?: GuideView; onDone: () => void }) {
  const store = useGardenStore();
  const areas = useRecords('area');
  const [name, setName] = useState(plant.name);
  const [areaId, setAreaId] = useState(plant.areaId);
  const [layer, setLayer] = useState(plant.layer ?? '');
  const growing = useGrowing(plant.container);
  const { save, saving, failure } = useSave();
  const choices = orderAreas(areas).flatMap(({ area, children }) => [area, ...children]);

  return (
    <form
      className="card-sm space-y-3 p-3"
      onSubmit={e => {
        e.preventDefault();
        void save(async () => {
          await store.updatePlant(plant.id, {
            name,
            areaId,
            layer: LAYERS.find(l => l === layer),
            container: growing.container,
          });
          onDone();
        });
      }}
    >
      <div>
        <label htmlFor="edit-name" className="label">
          Name
        </label>
        <input id="edit-name" className="input" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div>
        <label htmlFor="edit-area" className="label">
          Area
        </label>
        <select id="edit-area" className="select" value={areaId} onChange={e => setAreaId(e.target.value)}>
          {choices.map(a => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="edit-layer" className="label">
          Layer
        </label>
        <select id="edit-layer" className="select" value={layer} onChange={e => setLayer(e.target.value as typeof layer)}>
          <option value="">{guide ? `Guide's: ${words(guide.layer)}` : "Guide's"}</option>
          {LAYERS.map(l => (
            <option key={l} value={l}>
              {words(l)}
            </option>
          ))}
        </select>
      </div>
      {growing.fields}
      <Failure message={failure} />
      <button type="submit" className="btn-primary" disabled={saving || !name.trim()}>
        Save
      </button>
    </form>
  );
}

function RemovePanel({ plant, onDone }: { plant: Plant; onDone: () => void }) {
  const store = useGardenStore();
  const today = toLocalDate(new Date());
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState<RemovalReason>('finished');
  const { save, saving, failure } = useSave();

  return (
    <form
      className="card-sm space-y-3 p-3"
      onSubmit={e => {
        e.preventDefault();
        void save(async () => {
          await store.removePlant(plant.id, { date, reason });
          onDone();
        });
      }}
    >
      <p className="text-sm text-garden-100">
        Removing keeps the Plant and its history, and cancels its Tasks.
      </p>
      <div>
        <label htmlFor="removed-on" className="label">
          Removed on
        </label>
        <input id="removed-on" type="date" className="input" value={date} max={today} onChange={e => setDate(e.target.value)} />
      </div>
      <div>
        <label htmlFor="removed-why" className="label">
          Why
        </label>
        <select id="removed-why" className="select" value={reason} onChange={e => setReason(e.target.value as RemovalReason)}>
          {REMOVAL_REASONS.map(r => (
            <option key={r} value={r}>
              {REASON_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <Failure message={failure} />
      <button type="submit" className="btn-primary" disabled={saving || !date}>
        Remove {plant.name}
      </button>
    </form>
  );
}
