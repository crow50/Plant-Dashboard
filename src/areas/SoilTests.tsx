// Soil Tests on an Area (issue #81): record dated readings, and see the latest and the history.
// Nothing is advised from a test: no reminders, no suggestions.
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { latestTest, testsOf, type NewSoilTest } from '../db/soilPlanners';
import { useGardenStore, useRecords } from '../db/react';
import type { Area, SoilMethod, SoilTest } from '../db/records';
import { toLocalDate } from '../scheduling/dates';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import { NotFoundRedirect } from '../components/NotFoundNotice';
import { quietNotFound } from '../components/notFound';
import { BackLink } from '../components/BackLink';

const day = (date: string) => format(parseISO(date), 'PP');

/** The readings a test has, as label and value, in a fixed order. */
function readings(test: SoilTest): [string, string][] {
  const rows: [string, string | undefined][] = [
    ['pH', test.ph?.toString()],
    ['Nitrogen', test.nitrogenPpm !== undefined ? `${test.nitrogenPpm} ppm` : undefined],
    ['Phosphorus', test.phosphorusPpm !== undefined ? `${test.phosphorusPpm} ppm` : undefined],
    ['Potassium', test.potassiumPpm !== undefined ? `${test.potassiumPpm} ppm` : undefined],
    ['Organic matter', test.organicMatter !== undefined ? `${test.organicMatter}%` : undefined],
    ['Texture', test.texture],
  ];
  return rows.flatMap(([label, value]) => (value === undefined ? [] : [[label, value] as [string, string]]));
}

const methodText = (test: SoilTest) => (test.method === 'lab' ? `Lab${test.lab ? `: ${test.lab}` : ''}` : 'Home kit');

function TestCard({ test, title }: { test: SoilTest; title: string }) {
  return (
    <section className="card space-y-2 p-4" aria-label={title}>
      <h3 className="font-semibold text-white">{title}</h3>
      <p className="text-sm text-garden-300">
        {day(test.date)} · {methodText(test)}
      </p>
      <dl className="grid grid-cols-2 gap-1 text-sm text-garden-100">
        {readings(test).map(([label, value]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {test.note && <p className="text-sm text-garden-200">{test.note}</p>}
    </section>
  );
}

/** On the Area page: the latest test, the earlier ones, and a way to add one. */
export function SoilSection({ area, areas }: { area: Area; areas: readonly Area[] }) {
  const tests = useRecords('soilTest');
  const own = testsOf(tests, area.id);
  const latest = latestTest(tests, area, areas);
  const earlier = own.filter(t => t.id !== latest?.test.id);

  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-white">Soil tests</h2>
      {latest ? (
        <>
          <TestCard
            test={latest.test}
            title={latest.inheritedFrom ? `Latest, from ${latest.inheritedFrom.name}` : 'Latest soil test'}
          />
          {!latest.inheritedFrom && (
            <Link to={`/garden/areas/${area.id}/soil/${latest.test.id}`} className="text-sm text-garden-300 underline">
              Edit or delete this test
            </Link>
          )}
        </>
      ) : (
        <p className="text-sm text-garden-300">No soil tests yet. Plants here use the soil set on the Area.</p>
      )}
      {earlier.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-garden-100">Earlier tests</h3>
          <ul className="space-y-1">
            {earlier.map(test => (
              <li key={test.id}>
                <Link
                  to={`/garden/areas/${area.id}/soil/${test.id}`}
                  className="card-sm flex items-center justify-between gap-3 p-3 text-sm text-white"
                >
                  <span>{day(test.date)}</span>
                  <span className="text-garden-300">{readings(test).map(([l, v]) => `${l} ${v}`).join(' · ')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link to={`/garden/areas/${area.id}/soil/new`} className="btn-secondary block text-center">
        Add a soil test
      </Link>
    </section>
  );
}

const typed = (value: string) => (value.trim() === '' ? undefined : Number(value));

function SoilTestForm({ area, initial }: { area: Area; initial?: SoilTest }) {
  const store = useGardenStore();
  const navigate = useNavigate();
  const today = toLocalDate(new Date());
  const { save, saving, failure, fail } = useSave();
  const [date, setDate] = useState(initial?.date ?? today);
  const [method, setMethod] = useState<SoilMethod>(initial?.method ?? 'kit');
  const [lab, setLab] = useState(initial?.lab ?? '');
  const [ph, setPh] = useState(initial?.ph?.toString() ?? '');
  const [n, setN] = useState(initial?.nitrogenPpm?.toString() ?? '');
  const [p, setP] = useState(initial?.phosphorusPpm?.toString() ?? '');
  const [k, setK] = useState(initial?.potassiumPpm?.toString() ?? '');
  const [om, setOm] = useState(initial?.organicMatter?.toString() ?? '');
  const [texture, setTexture] = useState(initial?.texture ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const back = `/garden/areas/${area.id}`;

  const number = (id: string, label: string, value: string, set: (v: string) => void, step = 'any') => (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" type="number" inputMode="decimal" step={step} min={0} value={value} onChange={e => set(e.target.value)} />
    </div>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={event => {
        event.preventDefault();
        const input: NewSoilTest = {
          areaId: area.id,
          date,
          method,
          ph: typed(ph),
          nitrogenPpm: typed(n),
          phosphorusPpm: typed(p),
          potassiumPpm: typed(k),
          organicMatter: typed(om),
          texture,
          lab,
          note,
        };
        if ([input.ph, input.nitrogenPpm, input.phosphorusPpm, input.potassiumPpm, input.organicMatter].some(v => v !== undefined && Number.isNaN(v))) {
          fail('Readings are numbers');
          return;
        }
        void save(async () => {
          if (initial) await store.updateSoilTest(initial.id, input);
          else await store.createSoilTest(input);
          navigate(back, { replace: true });
        });
      }}
    >
      <BackLink to={back}>{area.name}</BackLink>
      <h1 className="text-2xl font-semibold text-white">{initial ? 'Edit soil test' : `Soil test for ${area.name}`}</h1>
      <div>
        <label className="label" htmlFor="soil-date">
          Date tested
        </label>
        <input id="soil-date" type="date" className="input" value={date} max={today} onChange={e => setDate(e.target.value)} />
      </div>
      <div role="radiogroup" aria-label="How it was tested" className="flex gap-4 text-sm text-garden-100">
        {(['kit', 'lab'] as const).map(m => (
          <label key={m} className="flex items-center gap-2">
            <input type="radio" name="soil-method" checked={method === m} onChange={() => setMethod(m)} />
            {m === 'kit' ? 'Home kit' : 'Lab'}
          </label>
        ))}
      </div>
      {method === 'lab' && (
        <div>
          <label className="label" htmlFor="soil-lab">
            Lab name (optional)
          </label>
          <input id="soil-lab" className="input" value={lab} onChange={e => setLab(e.target.value)} />
        </div>
      )}
      {number('soil-ph', 'pH', ph, setPh)}
      <div className="grid grid-cols-3 gap-2">
        {number('soil-n', 'Nitrogen (ppm)', n, setN)}
        {number('soil-p', 'Phosphorus (ppm)', p, setP)}
        {number('soil-k', 'Potassium (ppm)', k, setK)}
      </div>
      {number('soil-om', 'Organic matter (%)', om, setOm)}
      <div>
        <label className="label" htmlFor="soil-texture">
          Texture
        </label>
        <input id="soil-texture" className="input" placeholder="Sandy loam" value={texture} onChange={e => setTexture(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="soil-note">
          Note (optional)
        </label>
        <input id="soil-note" className="input" value={note} onChange={e => setNote(e.target.value)} />
      </div>
      <Failure message={failure} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {initial ? 'Save' : 'Save soil test'}
        </button>
        {initial && (
          <button type="button" className="btn-danger" onClick={() => setConfirmDelete(c => !c)}>
            Delete
          </button>
        )}
      </div>
      {confirmDelete && initial && (
        <button
          type="button"
          className="btn-danger w-full"
          disabled={saving}
          onClick={() =>
            void save(async () => {
              quietNotFound();
              await store.deleteSoilTest(initial.id);
              navigate(back, { replace: true });
            })
          }
        >
          Yes, delete the test from {day(initial.date)}
        </button>
      )}
    </form>
  );
}

export function NewSoilTestPage() {
  const { areaId } = useParams();
  const area = useRecords('area').find(a => a.id === areaId);
  if (!area) return <NotFoundRedirect to="/garden" what="Area" />;
  return <SoilTestForm area={area} />;
}

export function EditSoilTestPage() {
  const { areaId, testId } = useParams();
  const area = useRecords('area').find(a => a.id === areaId);
  const test = useRecords('soilTest').find(t => t.id === testId && t.areaId === areaId);
  if (!area) return <NotFoundRedirect to="/garden" what="Area" />;
  if (!test) return <NotFoundRedirect to={`/garden/areas/${area.id}`} what="soil test" />;
  return <SoilTestForm key={test.id} area={area} initial={test} />;
}
