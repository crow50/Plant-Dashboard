// VARIANT A: Area cards, batch first. One card per Area (nearest Permaculture Zone first).
// Each card shows one big "Done all" per task type; expand a type to untick plants (per-plant exceptions).
// Skip / snooze live behind a "⋯" on the type row and apply to whatever is ticked.
import { useState } from 'react';
import { Check, ChevronDown, MoreHorizontal } from 'lucide-react';
import { AreaGroup, KINDS, Kind, KIND_META, Today, Wx, zoneLabel } from './data';
import { KIND_ICON, KIND_TONE, OverdueChip, TodayHeader, WeatherBanners } from './shared';

function AreaCard({ g, today }: { g: AreaGroup; today: Today }) {
  const [expanded, setExpanded] = useState<Kind | null>(null);
  const [menu, setMenu] = useState<Kind | null>(null);
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const open = g.rows.filter(r => r.status === 'due');
  const done = g.rows.length - open.length;

  if (open.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-garden-700 bg-garden-800/60 px-4 py-3 text-garden-300">
        <Check size={16} className="text-garden-400" /> <span className="text-sm">{g.area.name} · all handled</span>
        <span className="ml-auto text-xs">{zoneLabel(g.area)}</span>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-3">
        <span className="badge bg-garden-600 text-garden-50">{zoneLabel(g.area)}</span>
        <div className="min-w-0 flex-1"><div className="truncate font-semibold text-white">{g.area.name}</div><div className="text-xs text-garden-300">{g.area.kind}</div></div>
        <span className="text-xs text-garden-300">{done}/{g.rows.length}</span>
      </div>
      <div className="space-y-2 p-3">
        {KINDS.map(kind => {
          const rows = g.rows.filter(r => r.kind === kind);
          const due = rows.filter(r => r.status === 'due');
          if (rows.length === 0) return null;
          const Icon = KIND_ICON[kind];
          if (due.length === 0) return <div key={kind} className="px-2 text-xs text-garden-400">✓ {KIND_META[kind].label} · {rows.length} handled</div>;
          const picked = due.filter(r => !unticked.has(r.id));
          const isOpen = expanded === kind;
          return (
            <div key={kind} className="rounded-lg bg-garden-700/70">
              <div className="flex items-center gap-2 p-2">
                <button onClick={() => setExpanded(isOpen ? null : kind)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <span className={`rounded-lg p-2 ${KIND_TONE[kind]}`}><Icon size={16} /></span>
                  <span className="min-w-0"><span className="font-medium text-white">{KIND_META[kind].label}</span> <span className="text-sm text-garden-300">· {due.length} {due.length === 1 ? 'plant' : 'plants'}</span></span>
                  <ChevronDown size={14} className={`text-garden-400 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                <button onClick={() => setMenu(menu === kind ? null : kind)} className="rounded-lg p-2.5 text-garden-300 active:bg-garden-600" aria-label="Skip or snooze"><MoreHorizontal size={18} /></button>
                <button disabled={picked.length === 0} onClick={() => today.apply(picked.map(r => r.id), 'done')} className="min-h-11 rounded-lg bg-garden-500 px-3 font-semibold text-white active:bg-garden-400 disabled:opacity-40">
                  {picked.length === due.length ? 'Done all' : `Done ${picked.length} of ${due.length}`}
                </button>
              </div>
              {menu === kind && (
                <div className="flex flex-wrap items-center gap-2 border-t border-garden-600 px-2 py-2 text-sm">
                  <span className="text-garden-300">For {picked.length}:</span>
                  <button onClick={() => { today.apply(picked.map(r => r.id), 'skipped'); setMenu(null); }} className="rounded-lg bg-garden-600 px-3 py-2">Skip</button>
                  {[1, 3, 7].map(d => <button key={d} onClick={() => { today.apply(picked.map(r => r.id), 'snoozed', d); setMenu(null); }} className="rounded-lg bg-garden-600 px-3 py-2">Snooze {d === 7 ? '1 wk' : `${d}d`}</button>)}
                </div>
              )}
              {isOpen && (
                <ul className="border-t border-garden-600">
                  {due.map(r => {
                    const on = !unticked.has(r.id);
                    return (
                      <li key={r.id}>
                        <label className="flex min-h-12 items-center gap-3 px-3 py-2">
                          <input type="checkbox" checked={on} className="h-5 w-5 accent-lime-500" onChange={() => setUnticked(s => { const n = new Set(s); if (on) n.add(r.id); else n.delete(r.id); return n; })} />
                          <span className={`flex-1 text-sm ${on ? 'text-white' : 'text-garden-400 line-through'}`}>{r.plant.name}{r.note && <span className="block text-xs text-garden-400 no-underline">{r.note}</span>}</span>
                          <OverdueChip days={r.overdue} />
                        </label>
                      </li>
                    );
                  })}
                  <li className="px-3 pb-2 text-xs text-garden-400">Untick a plant to leave it out of the batch; it stays due.</li>
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function VariantA({ today, wx }: { today: Today; wx: Wx }) {
  return (
    <>
      <TodayHeader today={today} />
      <WeatherBanners wx={wx} rows={today.rows} today={today} />
      <div className="space-y-3">{today.groups.map(g => <AreaCard key={g.area.id} g={g} today={today} />)}</div>
    </>
  );
}
