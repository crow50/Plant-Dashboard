// PROTOTYPE (throwaway), variant C: "Start from your scale".
// Asks what the owner is growing first, and creates a set of starter Areas from a template (so a homestead
// does not build five Areas by hand). Then location, then a review with an inline Drive toggle. Lands on the
// Garden tab, Areas ready and empty; Plants are added per Area afterwards. Today stays empty until then.
import { useState } from 'react';
import { Leaf } from 'lucide-react';
import { SCALES, useDemo, type LookupMode } from './data';
import { AppShell, AreaForm, DriveCard, Dots, Empty, GardenList, LocationStep, PlantPicker, RestoreSheet, Sheet, TodayRows, type Tab } from './shared';

type Step = 'welcome' | 'scale' | 'areas' | 'where' | 'review' | 'app';
const ORDER: Step[] = ['scale', 'areas', 'where', 'review'];

export default function VariantC({ lookup }: { lookup: LookupMode }) {
  const demo = useDemo();
  const [step, setStep] = useState<Step>('welcome');
  const [tab, setTab] = useState<Tab>('garden');
  const [scale, setScale] = useState<string | null>(null);
  const [off, setOff] = useState<string[]>([]);
  const [restore, setRestore] = useState(false);
  const [sheet, setSheet] = useState<null | 'area' | 'plant'>(null);
  const [plantArea, setPlantArea] = useState<string | undefined>();
  const tpl = SCALES.find(s => s.id === scale);
  const next = () => setStep(ORDER[ORDER.indexOf(step as never) + 1] ?? 'app');
  const finish = () => {
    tpl?.areas.filter(a => !off.includes(a.name)).forEach(a => demo.addArea(a));
    setStep('app');
    setTab('garden');
  };

  if (step === 'welcome') {
    return (
      <div className="flex flex-1 flex-col justify-between p-6">
        <div className="mt-16 text-center"><Leaf size={56} className="mx-auto text-garden-300" /><h1 className="mt-4 text-3xl font-bold text-white">Plant Dashboard</h1><p className="mt-2 text-garden-300">Tell us what you’re growing and we’ll set up the places for it.</p></div>
        <div className="space-y-3">
          <button className="btn-primary w-full py-3 text-lg" onClick={() => setStep('scale')}>Get started</button>
          <button className="w-full py-3 text-garden-300 underline" onClick={() => setRestore(true)}>I already have a garden</button>
        </div>
        {restore && <RestoreSheet onClose={() => setRestore(false)} />}
      </div>
    );
  }
  if (step !== 'app') {
    const at = ORDER.indexOf(step);
    return (
      <div className="flex flex-1 flex-col p-5">
        <Dots n={4} at={at} />
        <div className="mt-5 flex-1 overflow-y-auto">
          {step === 'scale' && <><h1 className="text-2xl font-bold text-white">What are you growing?</h1><p className="mb-4 mt-1 text-sm text-garden-300">Pick the closest. You can change every Area afterwards.</p>
            <div className="space-y-3">{SCALES.map(s => <button key={s.id} onClick={() => { setScale(s.id); setOff([]); }} className={`w-full rounded-xl border p-4 text-left ${scale === s.id ? 'border-garden-400 bg-garden-600' : 'border-garden-600 bg-garden-800'}`}><div className="font-semibold text-white">{s.title}</div><div className="text-sm text-garden-300">{s.blurb}</div></button>)}</div></>}
          {step === 'areas' && tpl && <><h1 className="text-2xl font-bold text-white">Your starter Areas</h1><p className="mb-4 mt-1 text-sm text-garden-300">Untick any you don’t need. Plants go in these later.</p>
            <div className="space-y-2">{tpl.areas.map(a => <label key={a.name} className="flex items-center gap-3 rounded-xl bg-garden-800 p-3"><input type="checkbox" className="h-5 w-5 accent-garden-400" checked={!off.includes(a.name)} onChange={e => setOff(o => (e.target.checked ? o.filter(n => n !== a.name) : [...o, a.name]))} /><span className="flex-1"><span className="block font-medium text-white">{a.name}</span><span className="text-xs text-garden-300">{a.kind} · Permaculture Zone {a.zone}{a.sheltered ? ' · sheltered' : ''}</span></span></label>)}</div></>}
          {step === 'where' && <><h1 className="text-2xl font-bold text-white">Where is it?</h1><p className="mb-4 mt-1 text-sm text-garden-300">Sets your Hardiness Zone and local weather.</p><LocationStep lookup={lookup} onChange={demo.setLoc} /></>}
          {step === 'review' && <><h1 className="text-2xl font-bold text-white">Ready</h1>
            <div className="mb-4 mt-3 space-y-2 rounded-xl bg-garden-800 p-4 text-sm"><div><label className="label" htmlFor="gn">Garden name</label><input id="gn" className="input" value={demo.name} onChange={e => demo.setName(e.target.value)} /></div><div className="text-garden-200">Zone {demo.loc?.zone} · {tpl?.areas.filter(a => !off.includes(a.name)).length} Areas</div></div>
            <DriveCard demo={demo} /></>}
        </div>
        <div className="flex gap-3 pt-3">
          {step !== 'scale' && <button className="btn-secondary px-5 py-3" onClick={() => setStep(ORDER[at - 1])}>Back</button>}
          <button className="btn-primary flex-1 py-3 disabled:opacity-40" disabled={(step === 'scale' && !scale) || (step === 'where' && !demo.loc)} onClick={step === 'review' ? finish : next}>{step === 'review' ? 'Open my garden' : 'Continue'}</button>
        </div>
      </div>
    );
  }

  const today = demo.plants.length ? <TodayRows demo={demo} /> : <div className="space-y-3"><h1 className="text-2xl font-bold text-white">Today</h1><Empty title="Nothing due yet" body="Add Plants to your Areas and their Tasks appear here."><button className="btn-primary mt-2" onClick={() => setTab('garden')}>Go to Garden</button></Empty></div>;
  const garden = <GardenList demo={demo} emptyArea="Empty. Tap + Plant." onAddArea={() => setSheet('area')} onAddPlant={a => { setPlantArea(a); setSheet('plant'); }} emptyNoAreas={<Empty title="No Areas" body="You unticked every starter Area."><button className="btn-primary mt-2" onClick={() => setSheet('area')}>Add an Area</button></Empty>} />;
  return (
    <>
      <AppShell tab={tab} setTab={setTab} demo={demo} today={today} garden={garden} />
      {sheet === 'area' && <Sheet title="New Area" onClose={() => setSheet(null)}><AreaForm onAdd={a => { demo.addArea(a); setSheet(null); }} /></Sheet>}
      {sheet === 'plant' && <Sheet title="Add a Plant" onClose={() => setSheet(null)}><PlantPicker areas={demo.areas} fixedAreaId={plantArea} onAdd={(g, a, f) => { demo.addPlant(g, a, f); setSheet(null); }} /></Sheet>}
    </>
  );
}
