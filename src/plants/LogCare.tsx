import { useState } from 'react';
import { drawable, drawsDown, previewDraw } from '../db/draw';
import { overMaxRate } from '../feeding/suggest';
import { useGardenStore, useRecords } from '../db/react';
import type { LogKind } from '../db/records';
import { UNITS } from '../guides/constants';
import { toLocalDate } from '../scheduling/dates';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import { formatAmount, type Unit } from '../supplies/units';
import { CARE_LABELS, type GuideView } from './guides';
import { useGuides } from './useGuides';

const PLANT_KINDS: LogKind[] = ['water', 'feed', 'amend', 'harvest', 'inspect', 'note'];
/** A whole Area is logged at once, so no harvest (its parts differ by Plant) and no note. */
const AREA_KINDS: LogKind[] = ['water', 'feed', 'amend', 'inspect'];

export type Logged = { entryIds: string[]; message: string; endsPlant?: boolean };

/** Records care for a Plant, or for every Plant growing in an Area, on today or an earlier day (issue #74). */
export default function LogCare({
  target,
  guide,
  initialKind = 'water',
  plantCount = 1,
  lockedKind = false,
  defaults,
  onLogged,
}: {
  target: { plantId: string; name: string } | { areaId: string; name: string };
  guide?: GuideView;
  initialKind?: LogKind;
  /** For a whole Area: how many Plants the entry is written for. */
  plantCount?: number;
  /** The kind is fixed (a Task's own care), so the choice is not shown. */
  lockedKind?: boolean;
  /** A suggestion's Supply, amount and unit: what the form starts with, all of it editable. */
  defaults?: { supplyId?: string; amount?: number; unit?: Unit };
  onLogged: (logged: Logged) => void;
}) {
  const store = useGardenStore();
  const { guideOf } = useGuides();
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
  const shed = useRecords('supply')
    .filter(drawable)
    .sort((a, b) => a.name.localeCompare(b.name));
  const [supplyId, setSupplyId] = useState(() => {
    if (defaults) return defaults.supplyId ?? '';
    const last = lastDraw();
    return shed.some(s => s.id === last?.supplyId) ? last!.supplyId : '';
  });
  const [drawAmount, setDrawAmount] = useState(() =>
    defaults ? (defaults.amount === undefined ? '' : String(defaults.amount)) : lastDraw()?.supplyId === supplyId ? String(lastDraw()?.amount ?? '') : '',
  );
  const [drawUnit, setDrawUnit] = useState<Unit | ''>(defaults?.unit ?? '');
  const [warned, setWarned] = useState(true);
  const [mode, setMode] = useState<'each' | 'whole' | ''>('');
  const supply = shed.find(s => s.id === supplyId);
  const drawing = drawsDown(kind) && supply !== undefined;
  const unitOfDraw = (drawUnit || (supply && (localStorage.getItem(UNIT_KEY + supply.id) as Unit | null)) || supply?.unit || 'lb') as Unit;
  const amountNumber = Number(drawAmount);
  const preview = drawing && amountNumber > 0 ? previewDraw(supply, amountNumber, unitOfDraw) : undefined;
  const bulk = forArea && plantCount > 1;
  const total = bulk && mode === 'whole' ? amountNumber : amountNumber * plantCount;
  const bulkPreview = bulk && drawing && amountNumber > 0 && mode ? previewDraw(supply, total, unitOfDraw) : undefined;
  const drawBlocked =
    drawing && (!(amountNumber > 0) || preview === null || (bulk && !mode));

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
          const guideTasksOf = (id: string) => guideOf(id)?.tasks ?? {};
          const draw = drawing
            ? { supplyId: supply.id, amount: amountNumber, unit: unitOfDraw, ...(bulk && mode && { mode }) }
            : undefined;
          const entryIds =
            'areaId' in target
              ? await store.logAreaCare(target.areaId, care, guideTasksOf, draw)
              : [await store.logCare(target.plantId, care, guide?.tasks ?? {}, draw)];
          if (draw) rememberDraw(draw);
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
      <div className={lockedKind ? 'hidden' : 'flex flex-wrap gap-2'} role="radiogroup" aria-label="What happened">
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
      {drawsDown(kind) && shed.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="label">Draw from the Shed</legend>
          <select
            aria-label="Supply"
            className="select"
            value={supplyId}
            onChange={e => {
              setSupplyId(e.target.value);
              setDrawUnit('');
            }}
          >
            <option value="">Don't deduct</option>
            {shed.map(s => (
              <option key={s.id} value={s.id}>
                {s.name} ({formatAmount(s.quantity)} {s.unit})
              </option>
            ))}
          </select>
          {supply && (
            <>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor="draw-amount" className="label">
                    Amount{bulk ? ' (per Plant, or for the whole Area)' : ''}
                  </label>
                  <input id="draw-amount" className="input" inputMode="decimal" value={drawAmount} onChange={e => setDrawAmount(e.target.value)} />
                </div>
                <div className="w-28">
                  <label htmlFor="draw-unit" className="label">
                    Unit
                  </label>
                  <select id="draw-unit" className="select" value={unitOfDraw} onChange={e => setDrawUnit(e.target.value as Unit)}>
                    {UNITS.map(u => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {bulk && (
                <div role="radiogroup" aria-label="How the amount is meant" className="space-y-1 text-sm text-garden-100">
                  {(['each', 'whole'] as const).map(m => (
                    <label key={m} className="flex items-center gap-2">
                      <input type="radio" name="draw-mode" checked={mode === m} onChange={() => setMode(m)} />
                      {m === 'each'
                        ? `${drawAmount || 'This much'} ${unitOfDraw} for each of the ${plantCount} Plants`
                        : `${drawAmount || 'This much'} ${unitOfDraw} for the whole Area, shared out`}
                      {amountNumber > 0 && ` (${formatAmount(m === 'each' ? amountNumber * plantCount : amountNumber)} ${unitOfDraw} in all)`}
                    </label>
                  ))}
                </div>
              )}
              {warned && overMaxRate(guide, amountNumber, unitOfDraw) && (
                <p role="note" className="text-sm text-amber-200">
                  That is above this guide's maximum rate. Check your product label.{' '}
                  <button type="button" className="underline" onClick={() => setWarned(false)}>
                    Dismiss
                  </button>
                </p>
              )}
              {preview === null && (
                <p role="alert" className="text-sm text-red-300">
                  {unitOfDraw} and {supply.unit} need the Supply's density to convert. Add one on its page, or choose "Don't deduct".
                </p>
              )}
              {(bulkPreview ?? preview) && (
                <p role="status" className="text-sm text-garden-200">
                  Takes {formatAmount((bulkPreview ?? preview)!.want)} {supply.unit}.{' '}
                  {(bulkPreview ?? preview)!.short > 0
                    ? `Only ${formatAmount(supply.quantity)} ${supply.unit} in the Shed, so ${formatAmount((bulkPreview ?? preview)!.short)} ${supply.unit} short.`
                    : `${formatAmount((bulkPreview ?? preview)!.left)} ${supply.unit} left.`}
                </p>
              )}
            </>
          )}
        </fieldset>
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
        disabled={saving || !date || drawBlocked || (kind === 'note' && !note.trim()) || (kind === 'harvest' && amount !== '' && !(Number(amount) > 0))}
      >
        Log it
      </button>
    </form>
  );
}


const LAST_KEY = 'plant-dashboard:last-draw';
const UNIT_KEY = 'plant-dashboard:draw-unit:';

/** The last Supply, amount and unit drawn, so the next feed starts there. */
function lastDraw(): { supplyId: string; amount: number; unit: Unit } | undefined {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
}

function rememberDraw({ supplyId, amount, unit }: { supplyId: string; amount: number; unit: Unit }) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ supplyId, amount, unit }));
    localStorage.setItem(UNIT_KEY + supplyId, unit);
  } catch {
    // A full or blocked store only costs the pre-fill.
  }
}
