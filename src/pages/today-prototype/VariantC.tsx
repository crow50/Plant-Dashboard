// VARIANT C: By task type. Tabs for Water / Feed / Harvest / Inspect; inside a tab, flat rows grouped under
// Area headers (nearest zone first). Left checkbox completes one; "Done all" on an Area header batches that Area.
// Tapping a row opens a bottom sheet with Done / Skip / Snooze for that one Plant. Weather alerts collapse to one line.
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { KINDS, Kind, KIND_META, Row, Today, Wx, zoneLabel } from './data';
import { KIND_ICON, OverdueChip, TodayHeader, WeatherBanners } from './shared';

export default function VariantC({ today, wx }: { today: Today; wx: Wx }) {
  const [kind, setKind] = useState<Kind>('water');
  const [sheet, setSheet] = useState<string | null>(null);
  const sheetRow: Row | undefined = today.rows.find(r => r.id === sheet);
  const dueOf = (k: Kind) => today.rows.filter(r => r.kind === k && r.status === 'due').length;
  const groups = today.groups.map(g => ({ area: g.area, rows: g.rows.filter(r => r.kind === kind) })).filter(g => g.rows.length > 0);

  return (
    <>
      <TodayHeader today={today} />
      <WeatherBanners wx={wx} rows={today.rows} today={today} compact />
      <div className="sticky top-14 z-30 -mx-1 grid grid-cols-4 gap-1 rounded-xl bg-garden-900/95 p-1 backdrop-blur">
        {KINDS.map(k => {
          const Icon = KIND_ICON[k];
          return (
            <button key={k} onClick={() => setKind(k)} className={`flex min-h-14 flex-col items-center justify-center rounded-lg text-xs ${k === kind ? 'bg-garden-500 text-white' : 'bg-garden-800 text-garden-200'}`}>
              <span className="flex items-center gap-1 text-sm font-semibold"><Icon size={14} />{dueOf(k)}</span>{KIND_META[k].label}
            </button>
          );
        })}
      </div>
      {groups.length === 0 && <div className="p-8 text-center text-garden-300">No {KIND_META[kind].label.toLowerCase()} tasks today.</div>}
      {groups.map(g => {
        const due = g.rows.filter(r => r.status === 'due');
        return (
          <section key={g.area.id}>
            <div className="flex items-center gap-2 px-1 pb-1 pt-2">
              <span className="badge bg-garden-600 text-garden-50">{zoneLabel(g.area)}</span>
              <span className="flex-1 truncate text-sm font-semibold text-white">{g.area.name}</span>
              {due.length > 0
                ? <button onClick={() => today.apply(due.map(r => r.id), 'done')} className="min-h-10 rounded-lg bg-garden-600 px-3 text-sm font-medium text-white active:bg-garden-500">Done all ({due.length})</button>
                : <span className="text-xs text-garden-400">✓ handled</span>}
            </div>
            <ul className="divide-y divide-garden-700 overflow-hidden rounded-xl bg-garden-800">
              {g.rows.map(r => (
                <li key={r.id} className="flex items-center">
                  <button disabled={r.status !== 'due'} onClick={() => today.apply([r.id], 'done')} aria-label="Done" className="p-3 disabled:opacity-50">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-md border-2 border-garden-400 ${r.status === 'done' ? 'bg-garden-500' : ''}`}>{r.status === 'done' && <Check size={16} />}</span>
                  </button>
                  <button onClick={() => setSheet(r.id)} className="flex min-h-14 flex-1 items-center gap-2 py-2 pr-3 text-left">
                    <span className="flex-1"><span className={r.status === 'due' ? 'text-white' : 'text-garden-400 line-through'}>{r.plant.name}</span>
                      {r.status === 'skipped' && <span className="block text-xs text-garden-400">skipped</span>}
                      {r.status === 'snoozed' && <span className="block text-xs text-garden-400">snoozed {r.snoozeDays}d</span>}
                    </span>
                    {r.status === 'due' && <OverdueChip days={r.overdue} />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {sheetRow && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60" onClick={() => setSheet(null)}>
          <div className="w-full max-w-[430px] space-y-3 rounded-t-2xl bg-garden-800 p-4 pb-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-start gap-2">
              <div className="flex-1"><div className="text-lg font-semibold text-white">{sheetRow.plant.name}</div>
                <div className="text-sm text-garden-300">{KIND_META[sheetRow.kind].label} · {sheetRow.area.name} · {zoneLabel(sheetRow.area)}</div>
                {sheetRow.note && <div className="mt-1 text-xs text-amber-300">{sheetRow.note}</div>}</div>
              <button onClick={() => setSheet(null)} className="rounded-lg p-2 active:bg-garden-700"><X size={18} /></button>
            </div>
            {sheetRow.status === 'due' ? (
              <>
                <button onClick={() => { today.apply([sheetRow.id], 'done'); setSheet(null); }} className="min-h-12 w-full rounded-xl bg-garden-500 font-semibold text-white">Done</button>
                <div className="grid grid-cols-4 gap-2 text-sm">
                  <button onClick={() => { today.apply([sheetRow.id], 'skipped'); setSheet(null); }} className="min-h-12 rounded-xl bg-garden-700 text-garden-100">Skip</button>
                  {[1, 3, 7].map(d => <button key={d} onClick={() => { today.apply([sheetRow.id], 'snoozed', d); setSheet(null); }} className="min-h-12 rounded-xl bg-garden-700 text-garden-100">Snooze {d === 7 ? '1 wk' : `${d}d`}</button>)}
                </div>
              </>
            ) : <div className="text-sm text-garden-300">Already {sheetRow.status}. Use Undo in the toast to reverse.</div>}
          </div>
        </div>
      )}
    </>
  );
}
