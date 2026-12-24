import { useState } from 'react';
import { useGardenStore } from '../db/react';
import type { LogKind } from '../db/records';
import type { BuiltInGuide } from '../guides/schema';
import { UNITS } from '../guides/constants';
import { toLocalDate } from '../scheduling/dates';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import type { Unit } from '../supplies/units';
import { CARE_LABELS, guideById } from './guides';

const PLANT_KINDS: LogKind[] = ['water', 'feed', 'amend', 'harvest', 'inspect', 'note'];
/** A whole Area is logged at once, so no harvest (its parts differ by Plant) and no note. */
const AREA_KINDS: LogKind[] = ['water', 'feed', 'amend', 'inspect'];

export type Logged = { entryIds: string[]; message: string; endsPlant?: boolean };

/** Records care for a Plant, or for every Plant growing in an Area, on today or an earlier day (issue #74). */
export default function LogCare({
  target,
  guide,
  initialKind = 'water',
  onLogged,
}: {
  target: { plantId: string; name: string } | { areaId: string; name: string };
  guide?: BuiltInGuide;
  initialKind?: LogKind;
  onLogged: (logged: Logged) => void;
}) {
  const store = useGardenStore();
  const today = toLocalDate(new Date());
  const forArea = 'areaId' in target;
  const kinds = forArea ? AREA_KINDS : PLANT_KINDS;
  const [kind, setKind] = useState<LogKind>(kinds.includes(initialKind) ? initialKind : 'water');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const parts = guide?.harvest?.parts ?? [];
  const [part, setPart] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<Unit | ''>('');
  const { save, saving, failure } = useSave();

  const chosen = parts.find(p => p.part === (part || parts[0]?.part));
  const shownUnit = (unit || chosen?.amountUnit || 'each') as Unit;

  return (
    <form
      className="card-sm space-y-3 p-3"
      onSubmit={event => {
        event.preventDefault();
        void save(async () => {
          const care = {
            kind,
            date,
            ...(note.trim() && { note: note.trim() }),
            ...(kind === 'harvest' && {
              ...(chosen && { part: chosen.part }),
              ...(amount && { amount: Number(amount), unit: shownUnit }),
            }),
          };
          const guideTasksOf = (id: string) => guideById(id)?.tasks ?? {};
          const entryIds =
            'areaId' in target
              ? await store.logAreaCare(target.areaId, care, guideTasksOf)
              : [await store.logCare(target.plantId, care, guide?.tasks ?? {})];
          setNote('');
          setAmount('');
          onLogged({
            entryIds,
            message: `${CARE_LABELS[kind]}: ${forArea ? `all of ${target.name}` : target.name}.`,
            endsPlant: kind === 'harvest' && chosen?.afterHarvest === 'ends-plant',
          });
        });
      }}
    >
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What happened">
        {kinds.map(k => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={kind === k ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setKind(k)}
          >
            {CARE_LABELS[k]}
          </button>
        ))}
      </div>
      {kind === 'harvest' && parts.length > 0 && (
        <>
          <div>
            <label htmlFor="harvest-part" className="label">
              Part
            </label>
            <select id="harvest-part" className="select" value={part || parts[0].part} onChange={e => setPart(e.target.value)}>
              {parts.map(p => (
                <option key={p.part} value={p.part}>
                  {p.part}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor="harvest-amount" className="label">
                Amount (optional)
              </label>
              <input
                id="harvest-amount"
                className="input"
                inputMode="decimal"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
            </div>
            <div className="w-28">
              <label htmlFor="harvest-unit" className="label">
                Unit
              </label>
              <select
                id="harvest-unit"
                className="select"
                value={shownUnit}
                onChange={e => setUnit(e.target.value as Unit)}
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}
      <div>
        <label htmlFor="care-date" className="label">
          Date
        </label>
        <input id="care-date" type="date" className="input" value={date} max={today} onChange={e => setDate(e.target.value)} />
      </div>
      <div>
        <label htmlFor="care-note" className="label">
          Note (optional)
        </label>
        <input id="care-note" className="input" value={note} onChange={e => setNote(e.target.value)} />
      </div>
      <Failure message={failure} />
      <button
        type="submit"
        className="btn-primary w-full"
        disabled={saving || !date || (kind === 'note' && !note.trim()) || (kind === 'harvest' && amount !== '' && !(Number(amount) > 0))}
      >
        Log it
      </button>
    </form>
  );
}

