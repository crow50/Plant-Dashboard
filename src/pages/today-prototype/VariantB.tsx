// VARIANT B: Walk the garden. One Area at a time, nearest zone first, swipe or tap Next.
// Tap a plant to complete just that one; then "Done rest / Skip rest / Snooze rest" clears whatever is left in that group.
// Exceptions are natural: do the ones you did, deal with the rest in one go.
import { useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { KINDS, KIND_META, Today, Wx, zoneLabel } from './data';
import { KIND_ICON, KIND_TONE, OverdueChip, TodayHeader, WeatherBanners } from './shared';

export default function VariantB({ today, wx }: { today: Today; wx: Wx }) {
  const [i, setI] = useState(0);
  const [snoozeFor, setSnoozeFor] = useState<string | null>(null);
  const touch = useRef<number | null>(null);
  const groups = today.groups;
  const idx = Math.min(i, groups.length - 1);
  const g = groups[idx];
  const go = (d: number) => { setSnoozeFor(null); setI(Math.max(0, Math.min(groups.length - 1, idx + d))); };
  const left = (gi: number) => groups[gi].rows.filter(r => r.status === 'due').length;

  return (
    <>
      <TodayHeader today={today} />
      <WeatherBanners wx={wx} rows={today.rows} today={today} />
      <div className="flex items-center justify-center gap-1.5">
        {groups.map((x, gi) => (
          <button key={x.area.id} onClick={() => go(gi - idx)} aria-label={x.area.name}
            className={`h-2.5 rounded-full transition-all ${gi === idx ? 'w-6 bg-white' : 'w-2.5'} ${left(gi) === 0 ? 'bg-garden-400' : gi === idx ? '' : 'bg-garden-600'}`} />
        ))}
      </div>
      <div className="card overflow-hidden" onTouchStart={e => (touch.current = e.touches[0].clientX)}
        onTouchEnd={e => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); touch.current = null; }}>
        <div className="flex items-center gap-2 border-b border-garden-700 p-3">
          <button onClick={() => go(-1)} disabled={idx === 0} className="rounded-lg p-2.5 active:bg-garden-700 disabled:opacity-30"><ChevronLeft size={20} /></button>
          <div className="min-w-0 flex-1 text-center">
            <div className="text-xs text-garden-300">Area {idx + 1} of {groups.length} · {zoneLabel(g.area)}</div>
            <div className="truncate text-lg font-semibold text-white">{g.area.name}</div>
          </div>
          <button onClick={() => go(1)} disabled={idx === groups.length - 1} className="rounded-lg p-2.5 active:bg-garden-700 disabled:opacity-30"><ChevronRight size={20} /></button>
        </div>
        {left(idx) === 0 && <div className="flex items-center justify-center gap-2 p-6 text-garden-300"><Check size={18} className="text-garden-400" />Everything here is handled</div>}
        {KINDS.map(kind => {
          const rows = g.rows.filter(r => r.kind === kind);
          if (rows.length === 0) return null;
          const due = rows.filter(r => r.status === 'due');
          const Icon = KIND_ICON[kind];
          return (
            <section key={kind} className="border-b border-garden-700 last:border-b-0">
              <div className="flex items-center gap-2 bg-garden-700/50 px-4 py-2 text-sm font-medium text-white">
                <span className={`rounded-md p-1.5 ${KIND_TONE[kind]}`}><Icon size={14} /></span>{KIND_META[kind].label}
                <span className="ml-auto text-xs font-normal text-garden-300">{due.length} left</span>
              </div>
              <ul>
                {rows.map(r => (
                  <li key={r.id}>
                    <button disabled={r.status !== 'due'} onClick={() => today.apply([r.id], 'done')} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-garden-700 disabled:opacity-50">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${r.status === 'due' ? 'border-garden-400' : 'border-garden-400 bg-garden-500'}`}>{r.status !== 'due' && <Check size={18} />}</span>
                      <span className="flex-1"><span className={r.status === 'due' ? 'text-white' : 'text-garden-300 line-through'}>{r.plant.name}</span>
                        {r.status === 'due' && r.note && <span className="block text-xs text-garden-400">{r.note}</span>}
                        {r.status === 'skipped' && <span className="block text-xs text-garden-400">skipped</span>}
                        {r.status === 'snoozed' && <span className="block text-xs text-garden-400">snoozed</span>}
                      </span>
                      {r.status === 'due' && <OverdueChip days={r.overdue} />}
                    </button>
                  </li>
                ))}
              </ul>
              {due.length > 0 && (
                <div className="space-y-2 px-4 pb-3 pt-1">
                  <div className="flex gap-2">
                    <button onClick={() => today.apply(due.map(r => r.id), 'done')} className="min-h-11 flex-[2] rounded-lg bg-garden-500 font-semibold text-white active:bg-garden-400">Done rest ({due.length})</button>
                    <button onClick={() => today.apply(due.map(r => r.id), 'skipped')} className="min-h-11 flex-1 rounded-lg bg-garden-700 text-garden-100">Skip rest</button>
                    <button onClick={() => setSnoozeFor(snoozeFor === `${g.area.id}${kind}` ? null : `${g.area.id}${kind}`)} className="min-h-11 flex-1 rounded-lg bg-garden-700 text-garden-100">Snooze…</button>
                  </div>
                  {snoozeFor === `${g.area.id}${kind}` && (
                    <div className="flex gap-2">
                      {[1, 3, 7].map(d => <button key={d} onClick={() => { today.apply(due.map(r => r.id), 'snoozed', d); setSnoozeFor(null); }} className="min-h-11 flex-1 rounded-lg bg-garden-600 text-white">{d === 7 ? '1 wk' : `${d} day${d > 1 ? 's' : ''}`}</button>)}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {idx < groups.length - 1 && (
        <button onClick={() => go(1)} className="min-h-12 w-full rounded-xl bg-garden-600 font-semibold text-white active:bg-garden-500">Next: {groups[idx + 1].area.name} <span className="text-garden-200">({left(idx + 1)})</span> ›</button>
      )}
    </>
  );
}
