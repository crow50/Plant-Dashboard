// PROTOTYPE (throwaway): pieces shared by all three variants (issue #55). Flows and layouts are NOT shared.
// Shared on purpose because they are already settled: the location step (ZIP first, fallbacks) and the
// four-tab shell. Everything the ticket asks about (order, skipping, first Area/Plant, Drive, empty states)
// lives in the variants.
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarCheck, Check, ChevronLeft, ChevronRight, Cloud, CloudOff, Crosshair, Package, RotateCcw, Search, Settings, Sprout, X,
} from 'lucide-react';
import { AREA_KINDS, GUIDES, LOOKUP_OPTIONS, STATES, ZONES, guessZone, lookupZip, phoneLocation } from './data';
import type { Demo, Guide, Loc, LookupMode, PArea } from './data';

export type Tab = 'today' | 'garden' | 'shed' | 'settings';

/** Phone-width frame. Sheets are absolutely positioned inside it so they stay in the phone column. */
export function Frame({ children }: { children: ReactNode }) {
  return <div className="relative mx-auto flex h-[calc(100dvh-4.5rem)] w-full max-w-[430px] flex-col overflow-hidden bg-garden-900">{children}</div>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/60" onClick={onClose}>
      <div className="max-h-[88%] w-full overflow-y-auto rounded-t-2xl bg-garden-800 p-4 pb-6" onClick={e => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 active:bg-garden-700" aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Dots({ n, at }: { n: number; at: number }) {
  return <div className="flex gap-1.5">{Array.from({ length: n }, (_, i) => <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= at ? 'bg-garden-400' : 'bg-garden-700'}`} />)}</div>;
}

/** Floating prototype switcher: variants (←/→), Restart, and a zone-lookup toggle. Hidden in production builds. */
const NAMES: Record<string, string> = { A: 'Location, then straight in', B: 'Guided to first Plant', C: 'Start from your scale' };
export function PrototypeSwitcher({ variants, current, lookup, onRestart }: { variants: string[]; current: string; lookup: LookupMode; onRestart: () => void }) {
  const [, setParams] = useSearchParams();
  const set = (k: string, v: string) => setParams(p => { const n = new URLSearchParams(p); n.set(k, v); return n; }, { replace: true });
  const go = (d: number) => set('onboarding', variants[(variants.indexOf(current) + d + variants.length) % variants.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (import.meta.env.PROD) return null;
  return (
    <div className="fixed bottom-2 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-black/90 px-2 py-1 text-white shadow-2xl ring-1 ring-white/20">
      <div className="flex items-center gap-1">
        <button onClick={() => go(-1)} className="rounded-full p-1.5 active:bg-white/20" aria-label="Previous variant"><ChevronLeft size={16} /></button>
        <span className="min-w-52 text-center text-sm font-medium">{current} ({NAMES[current]})</span>
        <button onClick={() => go(1)} className="rounded-full p-1.5 active:bg-white/20" aria-label="Next variant"><ChevronRight size={16} /></button>
        <button onClick={onRestart} className="rounded-full p-1.5 active:bg-white/20" aria-label="Restart"><RotateCcw size={14} /></button>
      </div>
      <div className="flex items-center justify-center gap-1 pb-0.5 text-xs">
        <span className="text-white/60">zone lookup:</span>
        {LOOKUP_OPTIONS.map(o => <button key={o} onClick={() => set('lookup', o)} className={`rounded-full px-2 py-0.5 ${o === lookup ? 'bg-white text-black' : 'bg-white/10'}`}>{o}</button>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- location step (settled input)
export function LocationStep({ lookup, onChange }: { lookup: LookupMode; onChange: (l: Loc | null) => void }) {
  const [zip, setZip] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'notfound' | 'offline'>('idle');
  const [coords, setCoords] = useState<{ lat?: number; lon?: number }>({});
  const [manual, setManual] = useState(false);
  const [geo, setGeo] = useState<'idle' | 'loading' | 'ok'>('idle');
  const [st, setSt] = useState('Florida');
  const [zone, setZone] = useState('');
  const [latTxt, setLatTxt] = useState('');
  const [lonTxt, setLonTxt] = useState('');
  const [result, setResult] = useState<Loc | null>(null);
  const set = (l: Loc | null) => { setResult(l); onChange(l); };

  async function onZip(v: string) {
    const z = v.replace(/\D/g, '').slice(0, 5);
    setZip(z);
    set(null);
    if (z.length < 5) { setStatus('idle'); return; }
    setStatus('loading');
    const r = await lookupZip(z, lookup);
    if (r === 'notfound' || r === 'offline') { setStatus(r); setManual(true); return; }
    setStatus('ok');
    setCoords({ lat: r.lat, lon: r.lon });
    set({ zip: z, lat: r.lat, lon: r.lon, zone: r.zone, source: 'zip' });
  }
  async function useDevice() {
    setManual(true);
    setGeo('loading');
    const c = await phoneLocation();
    setCoords(c);
    setLatTxt(String(c.lat));
    setLonTxt(String(c.lon));
    setGeo('ok');
  }
  function confirmManual() {
    const lat = parseFloat(latTxt), lon = parseFloat(lonTxt);
    const hasTyped = !Number.isNaN(lat) && !Number.isNaN(lon);
    const c = hasTyped ? { lat, lon } : coords;
    set({ zip: zip.length === 5 ? zip : undefined, ...c, zone, source: geo === 'ok' && !hasTyped ? 'device' : 'manual' });
  }
  const hasCoords = result?.lat !== undefined;

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="zip">ZIP code</label>
        <input id="zip" inputMode="numeric" className="input text-lg tracking-widest" placeholder="e.g. 32601" value={zip} onChange={e => onZip(e.target.value)} />
        <div className="mt-1 min-h-5 text-sm">
          {status === 'loading' && <span className="text-garden-300">Looking up your zone…</span>}
          {status === 'ok' && result && <span className="text-garden-200"><Check size={14} className="mr-1 inline" />Hardiness Zone {result.zone}</span>}
          {status === 'notfound' && <span className="text-amber-300">We couldn’t find that ZIP. Choose your zone below.</span>}
          {status === 'offline' && <span className="text-amber-300">Couldn’t reach the zone service. Choose your zone below, or try again later.</span>}
        </div>
      </div>
      {!manual && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <button onClick={useDevice} className="flex items-center gap-1 py-1.5 text-garden-300 underline"><Crosshair size={14} />Use my phone’s location</button>
          <button onClick={() => setManual(true)} className="py-1.5 text-garden-300 underline">Choose my zone by hand</button>
        </div>
      )}
      {manual && (
        <div className="space-y-3 rounded-xl border border-garden-600 bg-garden-800 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-garden-100">Set it by hand</span>
            <button onClick={useDevice} className="flex items-center gap-1 rounded-lg bg-garden-700 px-2.5 py-1.5 text-sm"><Crosshair size={14} />{geo === 'loading' ? 'Locating…' : 'Use my phone’s location'}</button>
          </div>
          {geo === 'ok' && <p className="text-sm text-garden-200">Got your location ({coords.lat}, {coords.lon}). A phone location gives coordinates, not a zone, so choose the zone too.</p>}
          <div>
            <label className="label" htmlFor="st">State</label>
            <select id="st" className="select" value={st} onChange={e => { setSt(e.target.value); setZone(''); set(null); }}>{STATES.map(s => <option key={s}>{s}</option>)}</select>
          </div>
          <div>
            <label className="label" htmlFor="zn">Hardiness Zone</label>
            <select id="zn" className="select" value={zone} onChange={e => { setZone(e.target.value); set(null); }}>
              <option value="">Choose…</option>
              {ZONES.map(z => <option key={z} value={z}>{z}{z === guessZone(st) ? `  (rough guess for ${st})` : ''}</option>)}
            </select>
          </div>
          <details className="text-sm text-garden-200">
            <summary className="cursor-pointer py-1">Type coordinates (needed for weather)</summary>
            <div className="mt-2 flex gap-2">
              <input className="input" inputMode="decimal" placeholder="Latitude" value={latTxt} onChange={e => setLatTxt(e.target.value)} />
              <input className="input" inputMode="decimal" placeholder="Longitude" value={lonTxt} onChange={e => setLonTxt(e.target.value)} />
            </div>
          </details>
          <button disabled={!zone} onClick={confirmManual} className="btn-primary w-full disabled:opacity-40">Use zone {zone || '…'}</button>
        </div>
      )}
      {result && (
        <div className="rounded-xl border border-garden-500 bg-garden-800 p-3 text-sm">
          <div className="font-medium text-white">Zone {result.zone} <span className="font-normal text-garden-300">· {result.source === 'zip' ? `from ZIP ${result.zip}` : result.source === 'device' ? 'zone chosen by hand, location from phone' : 'chosen by hand'}</span></div>
          <div className={hasCoords ? 'text-garden-300' : 'text-amber-300'}>{hasCoords ? 'Weather advisories: on' : 'No coordinates yet, so no weather advisories until you add them in Settings.'}</div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Area + Plant forms
export function AreaForm({ onAdd, defaultKind = 'Bed', submitLabel = 'Add Area' }: { onAdd: (a: Omit<PArea, 'id'>) => void; defaultKind?: string; submitLabel?: string }) {
  const first = AREA_KINDS.find(k => k.kind === defaultKind) ?? AREA_KINDS[0];
  const [kind, setKind] = useState(first.kind);
  const [name, setName] = useState(first.name);
  const [sheltered, setSheltered] = useState(first.sheltered);
  const [zone, setZone] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      <div>
        <div className="label">What kind of place is it?</div>
        <div className="flex flex-wrap gap-2">
          {AREA_KINDS.map(k => (
            <button key={k.kind} onClick={() => { setKind(k.kind); setName(k.name); setSheltered(k.sheltered); }}
              className={`rounded-full border px-3 py-2 text-sm ${kind === k.kind ? 'border-garden-400 bg-garden-600 text-white' : 'border-garden-600 bg-garden-700 text-garden-100'}`}>{k.label}</button>
          ))}
        </div>
      </div>
      <div><label className="label" htmlFor="an">Name</label><input id="an" className="input" value={name} onChange={e => setName(e.target.value)} /></div>
      <label className="flex items-start gap-3 rounded-lg bg-garden-700 p-3 text-sm">
        <input type="checkbox" className="mt-1 h-5 w-5 accent-garden-400" checked={sheltered} onChange={e => setSheltered(e.target.checked)} />
        <span><span className="font-medium text-white">Rain doesn’t reach it</span><br /><span className="text-garden-300">Sheltered: indoors, a greenhouse or a covered shelf. Rain is never offered as watering here.</span></span>
      </label>
      <details className="text-sm text-garden-200">
        <summary className="cursor-pointer py-1">More: Permaculture Zone (optional)</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5].map(z => <button key={z} onClick={() => setZone(zone === z ? null : z)} className={`h-10 w-10 rounded-full ${zone === z ? 'bg-garden-400 text-garden-900' : 'bg-garden-700'}`}>{z}</button>)}
        </div>
        <p className="mt-1 text-xs text-garden-300">How close it is to the house. Today walks Areas nearest first.</p>
      </details>
      <button disabled={!name.trim()} onClick={() => onAdd({ name: name.trim(), kind, sheltered, zone })} className="btn-primary w-full disabled:opacity-40">{submitLabel}</button>
    </div>
  );
}

export function PlantPicker({ areas, fixedAreaId, onAdd, submitLabel = 'Add to my Garden' }: { areas: PArea[]; fixedAreaId?: string; onAdd: (g: Guide, areaId: string, firstDue: 'today' | 'interval') => void; submitLabel?: string }) {
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<Guide | null>(null);
  const [areaId, setAreaId] = useState(fixedAreaId ?? areas[0]?.id ?? '');
  const [firstDue, setFirstDue] = useState<'today' | 'interval'>('today');
  const list = GUIDES.filter(g => g.name.toLowerCase().includes(q.toLowerCase()));
  if (pick) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg bg-garden-700 p-3"><div className="font-medium text-white">{pick.name}</div><div className="text-sm text-garden-300">{pick.layer} · {pick.uses} · watered about every {pick.every} days</div></div>
        {!fixedAreaId && areas.length > 1 && (
          <div><div className="label">Where is it?</div>
            <div className="flex flex-wrap gap-2">{areas.map(a => <button key={a.id} onClick={() => setAreaId(a.id)} className={`rounded-full border px-3 py-2 text-sm ${areaId === a.id ? 'border-garden-400 bg-garden-600' : 'border-garden-600 bg-garden-700'}`}>{a.name}</button>)}</div>
          </div>
        )}
        <div><div className="label">First watering</div>
          <div className="flex gap-2">
            {([['today', 'Due today'], ['interval', `In ${pick.every} days`]] as const).map(([v, l]) => <button key={v} onClick={() => setFirstDue(v)} className={`flex-1 rounded-lg border px-3 py-2.5 text-sm ${firstDue === v ? 'border-garden-400 bg-garden-600' : 'border-garden-600 bg-garden-700'}`}>{l}</button>)}
          </div>
          <p className="mt-1 text-xs text-garden-300">Prototype question: should a new Plant show a Task on Today at once, or only after one interval?</p>
        </div>
        <div className="flex gap-2"><button className="btn-secondary" onClick={() => setPick(null)}>Back</button><button className="btn-primary flex-1" onClick={() => onAdd(pick, areaId, firstDue)}>{submitLabel}</button></div>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="relative"><Search size={16} className="absolute left-3 top-3 text-garden-400" /><input className="input pl-9" placeholder="Search Plant Guides" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="max-h-64 divide-y divide-garden-700 overflow-y-auto rounded-lg bg-garden-700/50">
        {list.map(g => <button key={g.id} onClick={() => setPick(g)} className="flex w-full items-center justify-between px-3 py-3 text-left active:bg-garden-700"><span className="text-white">{g.name}</span><span className="text-xs text-garden-300">{g.layer} · {g.uses}</span></button>)}
        {list.length === 0 && <div className="p-3 text-sm text-garden-300">No built-in guide for “{q}”.</div>}
      </div>
      <button className="w-full rounded-lg border border-dashed border-garden-500 px-3 py-3 text-sm text-garden-200">+ Not listed? Create a Custom Plant Guide <span className="text-garden-400">(stub)</span></button>
    </div>
  );
}

// ---------------------------------------------------------------- Drive + restore (stubs)
export function DriveCard({ demo, tone = 'card' }: { demo: Demo; tone?: 'card' | 'plain' }) {
  return (
    <div className={tone === 'card' ? 'rounded-xl border border-garden-600 bg-garden-800 p-3' : ''}>
      <div className="flex items-start gap-3">
        {demo.drive ? <Cloud className="mt-0.5 text-garden-300" size={20} /> : <CloudOff className="mt-0.5 text-garden-400" size={20} />}
        <div className="flex-1 text-sm">
          <div className="font-medium text-white">Back up to Google Drive</div>
          <div className="text-garden-300">{demo.drive ? 'Connected. Syncs while the app is open. (prototype stub)' : 'Keeps a copy in a private app folder and lets you restore on a new phone. Syncs while the app is open.'}</div>
          {!demo.drive && <button onClick={() => demo.setDrive(true)} className="mt-2 rounded-lg bg-garden-500 px-3 py-2 font-medium text-white">Connect Google Drive</button>}
        </div>
      </div>
    </div>
  );
}

export function RestoreSheet({ onClose }: { onClose: () => void }) {
  const [found, setFound] = useState(false);
  return (
    <Sheet title="I already have a garden" onClose={onClose}>
      <div className="space-y-3 text-sm">
        {!found ? (
          <>
            <button onClick={() => setFound(true)} className="flex w-full items-center gap-3 rounded-xl bg-garden-700 p-3 text-left"><Cloud size={20} /><span><span className="block font-medium text-white">Restore from Google Drive</span><span className="text-garden-300">Sign in; an empty device restores with no further questions.</span></span></button>
            <button onClick={() => setFound(true)} className="flex w-full items-center gap-3 rounded-xl bg-garden-700 p-3 text-left"><Package size={20} /><span><span className="block font-medium text-white">Import a backup file</span><span className="text-garden-300">A plant-dashboard-….json export. You see a preview before anything is written.</span></span></button>
          </>
        ) : (
          <div className="rounded-xl border border-garden-500 bg-garden-700 p-3">
            <div className="font-medium text-white">Found “Homestead”</div>
            <div className="text-garden-300">212 records · written 3 days ago</div>
            <button onClick={onClose} className="btn-primary mt-3 w-full">Restore this garden</button>
            <p className="mt-2 text-xs text-garden-300">Prototype stops here: restoring lands directly on Today with no setup.</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- the settled four-tab shell + stub tabs
export function AppShell({ tab, setTab, today, garden, demo, badge }: { tab: Tab; setTab: (t: Tab) => void; today: ReactNode; garden: ReactNode; demo: Demo; badge?: boolean }) {
  const tabs: [Tab, string, typeof Sprout][] = [['today', 'Today', CalendarCheck], ['garden', 'Garden', Sprout], ['shed', 'Shed', Package], ['settings', 'Settings', Settings]];
  return (
    <>
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'today' && today}
        {tab === 'garden' && garden}
        {tab === 'shed' && <Empty title="Your Shed is empty" body="Add fertilizer, soil and amendments here. Applying one to a Plant draws it down." />}
        {tab === 'settings' && <SettingsStub demo={demo} />}
      </div>
      <nav className="flex shrink-0 border-t border-garden-700 bg-garden-800">
        {tabs.map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs ${tab === k ? 'text-white' : 'text-garden-400'}`}>
            <Icon size={22} />{label}{k === 'settings' && badge && <span className="absolute right-[32%] top-2 h-2 w-2 rounded-full bg-amber-400" />}
          </button>
        ))}
      </nav>
    </>
  );
}

export function Empty({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <Sprout size={40} className="text-garden-500" />
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      <p className="max-w-xs text-sm text-garden-300">{body}</p>
      {children}
    </div>
  );
}

function SettingsStub({ demo }: { demo: Demo }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-white">Settings</h1>
      <div className="rounded-xl bg-garden-800 p-3 text-sm"><div className="text-garden-300">Garden</div><div className="font-medium text-white">{demo.name}</div>
        <div className="mt-2 text-garden-300">Location</div><div className="text-white">Zone {demo.loc?.zone} · {demo.loc?.zip ? `ZIP ${demo.loc.zip}` : 'no ZIP'} · {demo.loc?.lat !== undefined ? 'weather on' : 'weather off'}</div>
        <div className="mt-1 text-garden-400">Change location (stub)</div></div>
      <DriveCard demo={demo} />
      <div className="rounded-xl bg-garden-800 p-3 text-sm text-garden-300">Export, Import, Storage status, Install… (settled elsewhere)</div>
    </div>
  );
}

/** Today rows from in-memory Plants: one Water Task per Plant, due today or after one interval. */
export function TodayRows({ demo }: { demo: Demo }) {
  const due = demo.plants.filter(p => p.firstDue === 'today');
  const later = demo.plants.filter(p => p.firstDue === 'interval');
  const byArea = demo.areas.map(a => ({ a, rows: due.filter(p => p.areaId === a.id) })).filter(x => x.rows.length);
  const left = due.filter(p => !p.done).length;
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between"><h1 className="text-2xl font-bold text-white">Today</h1><span className="text-sm text-garden-200">{due.length - left} of {due.length} handled</span></div>
      {byArea.map(({ a, rows }) => (
        <div key={a.id}>
          <div className="mb-1 text-sm font-medium text-garden-200">{a.name}</div>
          {rows.map(p => (
            <button key={p.id} onClick={() => demo.toggleDone(p.id)} className={`mb-2 flex w-full items-center gap-3 rounded-xl p-4 text-left ${p.done ? 'bg-garden-800/60 text-garden-400 line-through' : 'bg-garden-700 text-white'}`}>
              <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${p.done ? 'border-garden-400 bg-garden-500' : 'border-garden-400'}`}>{p.done && <Check size={16} />}</span>
              <span className="flex-1"><span className="block font-medium">Water {p.guide.name}</span></span>
            </button>
          ))}
        </div>
      ))}
      {due.length === 0 && <div className="rounded-xl bg-garden-800 p-4 text-sm text-garden-200">Nothing due today.</div>}
      {later.length > 0 && <div className="text-sm text-garden-300">Coming up: {later.map(p => `${p.guide.name} in ${p.guide.every} days`).join(', ')}</div>}
    </div>
  );
}

/** Garden tab: Areas with their Plants. `emptyArea` is what an Area with no Plants shows. */
export function GardenList({ demo, onAddArea, onAddPlant, emptyNoAreas, emptyArea = 'No Plants yet' }: { demo: Demo; onAddArea: () => void; onAddPlant: (areaId?: string) => void; emptyNoAreas: ReactNode; emptyArea?: string }) {
  if (demo.areas.length === 0) return <>{emptyNoAreas}</>;
  const ordered = [...demo.areas].sort((a, b) => (a.zone ?? 9) - (b.zone ?? 9));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold text-white">Garden</h1><button onClick={onAddArea} className="rounded-lg bg-garden-700 px-3 py-2 text-sm">+ Area</button></div>
      {ordered.map(a => {
        const ps = demo.plants.filter(p => p.areaId === a.id);
        return (
          <div key={a.id} className="rounded-xl bg-garden-800 p-3">
            <div className="flex items-center justify-between"><div><div className="font-medium text-white">{a.name}</div><div className="text-xs text-garden-300">{a.kind}{a.zone !== null ? ` · Zone ${a.zone}` : ''}{a.sheltered ? ' · sheltered' : ''}</div></div><button onClick={() => onAddPlant(a.id)} className="rounded-lg bg-garden-600 px-3 py-2 text-sm">+ Plant</button></div>
            <div className="mt-2 text-sm text-garden-200">{ps.length ? ps.map(p => p.guide.name).join(', ') : <span className="text-garden-400">{emptyArea}</span>}</div>
          </div>
        );
      })}
    </div>
  );
}
