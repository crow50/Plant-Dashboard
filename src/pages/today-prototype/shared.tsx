// PROTOTYPE (throwaway): pieces shared by all three variants. Layouts are NOT shared.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CloudRain, Snowflake, ChevronLeft, ChevronRight, ChevronDown, Droplets, Zap, Scissors, Eye, Undo2 } from 'lucide-react';
import { format } from 'date-fns';
import { Kind, Row, Today, Wx, WX_OPTIONS, allPlants } from './data';

export const KIND_ICON: Record<Kind, typeof Droplets> = { water: Droplets, feed: Zap, harvest: Scissors, inspect: Eye };
export const KIND_TONE: Record<Kind, string> = {
  water: 'bg-blue-800 text-blue-100',
  feed: 'bg-amber-800 text-amber-100',
  harvest: 'bg-emerald-700 text-emerald-50',
  inspect: 'bg-purple-800 text-purple-100',
};

export function OverdueChip({ days }: { days: number }) {
  if (days <= 0) return null;
  return <span className="badge bg-red-900 text-red-200 whitespace-nowrap">{days}d late</span>;
}

export function TodayHeader({ today }: { today: Today }) {
  const pct = today.total ? Math.round((today.doneCount / today.total) * 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white leading-tight">Today</h1>
          <p className="text-garden-300 text-sm">{format(new Date(), 'EEEE, MMMM d')}</p>
        </div>
        <p className="text-sm text-garden-200">{today.doneCount} of {today.total} handled</p>
      </div>
      <div className="h-2 rounded-full bg-garden-700 overflow-hidden"><div className="h-full bg-garden-400 transition-all" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/** Weather advisories. Advisory only: nothing changes unless the owner taps. */
export function WeatherBanners({ wx, rows, today, compact = false }: { wx: Wx; rows: Row[]; today: Today; compact?: boolean }) {
  const [rainGone, setRainGone] = useState(false);
  const [frostGone, setFrostGone] = useState(false);
  const [open, setOpen] = useState(!compact);
  const rainTasks = rows.filter(r => r.status === 'due' && r.kind === 'water' && !r.area.indoor);
  const showRain = (wx === 'rain' || wx === 'both') && !rainGone && rainTasks.length > 0;
  const showFrost = (wx === 'frost' || wx === 'both') && !frostGone;
  const tender = allPlants.filter(p => p.tender);
  const count = Number(showRain) + Number(showFrost);
  if (count === 0) return null;

  const rain = (
    <div className="rounded-xl border border-blue-700 bg-blue-900/40 p-3 text-sm">
      <div className="flex items-start gap-2 text-blue-200">
        <CloudRain size={18} className="mt-0.5 shrink-0" />
        <div><span className="font-medium">Rain today (0.4")</span><div className="text-blue-300">{rainTasks.length} outdoor watering tasks may not be needed.</div></div>
      </div>
      <div className="mt-2 flex gap-2">
        <button onClick={() => { today.apply(rainTasks.map(r => r.id), 'done', undefined, true); setRainGone(true); }} className="flex-1 rounded-lg bg-blue-700 px-3 py-2.5 font-medium text-white active:bg-blue-600">Count rain as watering</button>
        <button onClick={() => setRainGone(true)} className="rounded-lg bg-garden-700 px-3 py-2.5 text-garden-100">Dismiss</button>
      </div>
    </div>
  );
  const frost = (
    <div className="rounded-xl border border-sky-600 bg-sky-900/40 p-3 text-sm">
      <div className="flex items-start gap-2 text-sky-200">
        <Snowflake size={18} className="mt-0.5 shrink-0" />
        <div><span className="font-medium">Frost tonight (low 30°F)</span><div className="text-sky-300">Tender: {tender.map(p => p.name.replace(/ ‘.*’/, '')).filter((n, i, a) => a.indexOf(n) === i).join(', ')}.</div></div>
      </div>
      <div className="mt-2"><button onClick={() => setFrostGone(true)} className="rounded-lg bg-garden-700 px-3 py-2.5 text-garden-100">Got it</button></div>
    </div>
  );

  return (
    <div className="space-y-2">
      {compact && (
        <button onClick={() => setOpen(o => !o)} className="flex w-full items-center justify-between rounded-xl border border-sky-700 bg-sky-900/30 px-3 py-2.5 text-sm text-sky-100">
          <span className="flex items-center gap-2"><Snowflake size={16} />{count} weather {count === 1 ? 'alert' : 'alerts'}{showFrost ? ': frost tonight' : ''}{showRain ? ', rain today' : ''}</span>
          <ChevronDown size={16} className={open ? 'rotate-180' : ''} />
        </button>
      )}
      {open && <>{showRain && rain}{showFrost && frost}</>}
    </div>
  );
}

export function UndoToast({ today }: { today: Today }) {
  if (!today.toast) return null;
  return (
    <div className="fixed inset-x-0 bottom-20 z-[70] flex justify-center px-4">
      <div className="flex w-full max-w-[430px] items-center gap-3 rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-900 shadow-xl">
        <span className="flex-1">{today.toast.text}</span>
        <button onClick={today.undo} className="flex items-center gap-1 font-semibold text-garden-700"><Undo2 size={16} />Undo</button>
      </div>
    </div>
  );
}

const VARIANT_NAMES: Record<string, string> = { A: 'Area cards, batch first', B: 'Walk the garden', C: 'By task type' };

/** Floating prototype switcher: variants (←/→ keys) plus a weather toggle. Hidden in production builds. */
export function PrototypeSwitcher({ variants, current, wx }: { variants: string[]; current: string; wx: Wx }) {
  const [, setParams] = useSearchParams();
  const go = (d: number) => {
    const i = variants.indexOf(current);
    const next = variants[(i + d + variants.length) % variants.length];
    setParams(p => { const n = new URLSearchParams(p); n.set('variant', next); return n; }, { replace: true });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (import.meta.env.PROD) return null;
  return (
    <div className="fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-black/90 px-2 py-1.5 text-white shadow-2xl ring-1 ring-white/20">
      <div className="flex items-center gap-1">
        <button onClick={() => go(-1)} className="rounded-full p-2 active:bg-white/20" aria-label="Previous variant"><ChevronLeft size={18} /></button>
        <span className="min-w-44 text-center text-sm font-medium">{current} ({VARIANT_NAMES[current]})</span>
        <button onClick={() => go(1)} className="rounded-full p-2 active:bg-white/20" aria-label="Next variant"><ChevronRight size={18} /></button>
      </div>
      <div className="flex items-center justify-center gap-1 pb-1 text-xs">
        <span className="text-white/60">weather:</span>
        {WX_OPTIONS.map(o => (
          <button key={o} onClick={() => setParams(p => { const n = new URLSearchParams(p); n.set('weather', o); return n; }, { replace: true })} className={`rounded-full px-2 py-0.5 ${o === wx ? 'bg-white text-black' : 'bg-white/10'}`}>{o}</button>
        ))}
      </div>
    </div>
  );
}
