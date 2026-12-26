import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { orderAreas } from '../areas/areas';
import { useGardenStore, useRecords } from '../db/react';
import { STAGES } from '../guides/constants';
import Toxicity from '../guides/Toxicity';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import { everyText, KIND_LABELS, seasonText, STAGE_LABELS, words, zoneFit, type GuideView } from './guides';
import { useGrowing } from './GrowingFields';
import FitCheck from './FitCheck';
import { useGuides } from './useGuides';
import { meets, phFit } from '../areas/neighbours';
import { latestTest } from '../db/soilPlanners';
import type { Recurrence, Stage, TaskKind } from '../db/records';
import { BackButton, BackLink } from '../components/BackLink';

/** Pick a Plant Guide, then an Area, and the Plant starts with the guide's Tasks (issue #72). */
export default function AddPlantPage() {
  const store = useGardenStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [garden] = useRecords('garden');
  const { search, guideOf } = useGuides();
  const areas = useRecords('area');
  const allPlants = useRecords('plant');
  const soilTests = useRecords('soilTest');
  const [query, setQuery] = useState('');
  // A Custom guide's own page can send you here with it already chosen.
  const [guide, setGuide] = useState<GuideView | undefined>(() => guideOf(params.get('guide') ?? ''));
  const [name, setName] = useState(guide?.name ?? '');
  const [areaId, setAreaId] = useState(params.get('area') ?? '');
  const [stage, setStage] = useState<Stage>('vegetative');
  const growing = useGrowing();
  const { save, saving, failure } = useSave();
  const choices = orderAreas(areas).flatMap(({ area, children }) => [area, ...children]);

  const pick = (chosen: GuideView) => {
    setGuide(chosen);
    setName(chosen.name);
    // A guide for a perennial that rests half the year still starts a new Plant growing.
    setStage('vegetative');
  };

  if (areas.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-white">Add a Plant</h1>
        <p className="text-garden-200">A Plant lives in an Area, so make one first.</p>
        <Link to="/garden/areas/new" className="btn-primary inline-block">
          Add an Area
        </Link>
      </div>
    );
  }

  if (!guide) {
    const found = search(query);
    const typed = query.trim();
    return (
      <div className="space-y-4">
        <BackLink to={areaId ? `/garden/areas/${areaId}` : '/garden'} plain>
          Back
        </BackLink>
        <h1 className="text-2xl font-semibold text-white">Add a Plant</h1>
        <div>
          <label htmlFor="guide-search" className="label">
            Search Plant Guides
          </label>
          <input
            id="guide-search"
            type="search"
            className="input"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Blueberry, herb, tree…"
          />
        </div>
        <ul className="space-y-2" aria-label="Plant Guides">
          {found.map(g => (
            <li key={g.id}>
              <button
                type="button"
                className="card-sm block w-full p-3 text-left text-white"
                onClick={() => pick(g)}
              >
                <span className="block font-medium">
                  {g.name}
                  {g.custom && (
                    <>
                      {' '}
                      <span className="badge bg-garden-600 text-garden-100">Yours</span>
                    </>
                  )}
                  {!g.custom && !g.reviews.core && (
                    <>
                      {' '}
                      <span className="badge bg-garden-700 text-garden-100">Not reviewed</span>
                    </>
                  )}
                </span>
                <span className="text-sm text-garden-300">
                  {[words(g.layer), ...g.uses.map(words)].join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {found.length === 0 && (
          <p className="text-sm text-garden-300">No Plant Guide matches that. You can make your own for it.</p>
        )}
        {typed && !found.some(g => g.name.toLowerCase() === typed.toLowerCase()) && (
          <Link
            to={`/guides/new?quick=1&name=${encodeURIComponent(typed)}${areaId ? `&area=${encodeURIComponent(areaId)}` : ''}`}
            className="btn-primary block text-center"
          >
            Add “{typed}” as my own plant
          </Link>
        )}
        <Link to="/guides/new" className="btn-secondary block text-center">
          Make my own Plant Guide
        </Link>
      </div>
    );
  }

  const tasks = Object.entries(guide.tasks) as [TaskKind, Recurrence][];

  // How the guide fits the Area chosen: its neighbours, and its pH range against the latest Soil Test (issue #82).
  const chosen = areas.find(a => a.id === areaId);
  const fitFor = (area: (typeof areas)[number]) => {
    const here = allPlants.filter(p => p.areaId === area.id);
    const test = latestTest(soilTests, area, areas)?.test;
    return { meetings: meets(guide, here, guideOf), ph: test?.ph, test };
  };
  const fitHere = chosen && fitFor(chosen);
  const clash = fitHere?.meetings.some(m => m.kind === 'bad') ?? false;
  const phOff = fitHere ? phFit(guide, fitHere.ph) === 'off' : false;
  const concern = clash || phOff;
  const betterAreas = chosen
    ? areas
        .filter(a => a.id !== chosen.id)
        .filter(a => {
          const other = fitFor(a);
          const fits = phFit(guide, other.ph);
          return !other.meetings.some(m => m.kind === 'bad') && fits !== 'off' && (fits === 'ok' || other.meetings.some(m => m.kind === 'good'));
        })
        .map(a => ({ id: a.id, name: a.name }))
    : [];
  const guildOffer = !!fitHere && chosen?.kind !== 'guild' && fitHere.meetings.some(m => m.kind === 'good');
  const fit = garden ? zoneFit(guide, garden) : 'unknown';

  return (
    <form
      className="space-y-4"
      onSubmit={event => {
        event.preventDefault();
        void save(async () => {
          const plant = await store.addPlant({ guideId: guide.id, areaId, name, stage, container: growing.container }, guide.tasks);
          navigate(`/plants/${plant.id}`, { replace: true });
        });
      }}
    >
      <BackButton onClick={() => setGuide(undefined)}>Choose another guide</BackButton>
      <h1 className="text-2xl font-semibold text-white">Add {guide.name}</h1>
      {!guide.custom && (
        <Link to={`/guides/new?copy=${guide.id}`} className="inline-flex min-h-11 items-center text-sm text-garden-300 underline">
          Copy this guide to change it
        </Link>
      )}
      {!guide.custom && !guide.reviews.core && (
        <p role="note" className="card-sm p-3 text-sm text-garden-200">
          The facts in this guide have not been reviewed yet. Check them against your own plant.
        </p>
      )}
      {fit === 'outside' && garden && (
        <p role="note" className="card-sm p-3 text-sm text-amber-200">
          This guide is for Hardiness Zones {guide.zones!.min} to {guide.zones!.max}. Your Garden is in Zone{' '}
          {garden.hardinessZone}, so it may need protection or may not thrive.
        </p>
      )}
      {guide.advisory && !chosen && (
        <section className="card-sm space-y-1 p-3 text-sm text-garden-100">
          <h2 className="font-semibold text-white">Before you add it</h2>
          <p>{guide.advisory}</p>
        </section>
      )}
      <Toxicity toxicity={guide.toxicity} />
      <div>
        <label htmlFor="plant-name" className="label">
          Name
        </label>
        <input id="plant-name" className="input" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div>
        <label htmlFor="plant-area" className="label">
          Area
        </label>
        <select id="plant-area" className="select" value={areaId} onChange={e => setAreaId(e.target.value)} required>
          <option value="" disabled>
            Choose an Area
          </option>
          {choices.map(area => (
            <option key={area.id} value={area.id}>
              {area.parentAreaId ? '— ' : ''}
              {area.name}
            </option>
          ))}
        </select>
      </div>
      {growing.fields}
      <div>
        <label htmlFor="plant-stage" className="label">
          Stage
        </label>
        <select id="plant-stage" className="select" value={stage} onChange={e => setStage(e.target.value as Stage)}>
          {STAGES.map(s => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      {chosen && fitHere && (
        <FitCheck
          guide={guide}
          areaName={chosen.name}
          meetings={fitHere.meetings}
          ph={fitHere.ph}
          phFrom={fitHere.test ? `${chosen.name}'s latest soil test (${fitHere.test.date})` : undefined}
          betterAreas={betterAreas}
          guildOffer={guildOffer}
          concern={concern}
          onPickArea={setAreaId}
          onMakeGuild={() =>
            void save(() =>
              store.updateArea(chosen.id, {
                name: chosen.name,
                kind: 'guild',
                sheltered: chosen.sheltered,
                heated: chosen.heated,
                ...(chosen.permacultureZone !== undefined && { permacultureZone: chosen.permacultureZone }),
                ...(chosen.parentAreaId && { parentAreaId: chosen.parentAreaId }),
                ...(chosen.soil && { soil: chosen.soil }),
              }),
            )
          }
        />
      )}
      <section className="text-sm text-garden-200">
        <h2 className="font-semibold text-white">Tasks it starts with</h2>
        <ul className="list-disc pl-5">
          {tasks.map(([kind, r]) => (
            <li key={kind}>
              {KIND_LABELS[kind]} {everyText(r.everyDays)}{seasonText(r.window)}
            </li>
          ))}
        </ul>
      </section>
      <Failure message={failure} />
      <button type="submit" className="btn-primary w-full" disabled={saving || !areaId || !name.trim()}>
        {concern ? 'Add anyway' : 'Add Plant'}
      </button>
    </form>
  );
}
