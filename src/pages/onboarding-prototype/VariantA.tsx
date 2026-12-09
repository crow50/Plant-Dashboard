// PROTOTYPE (throwaway), variant A: "Location, then straight in".
// Setup asks only for location + a name, then drops the owner on an empty Today whose "Get started" checklist
// carries everything else (first Area, first Plant, Drive). Nothing but location is asked up front.
import { useState } from 'react';
import { Check, Circle, Leaf } from 'lucide-react';
import { useDemo, type LookupMode } from './data';
import { AppShell, AreaForm, DriveCard, Empty, GardenList, LocationStep, PlantPicker, RestoreSheet, Sheet, TodayRows, type Tab } from './shared';

export default function VariantA({ lookup }: { lookup: LookupMode }) {
  const demo = useDemo();
  const [step, setStep] = useState<'welcome' | 'where' | 'app'>('welcome');
  const [tab, setTab] = useState<Tab>('today');
  const [sheet, setSheet] = useState<null | 'restore' | 'area' | 'plant' | 'drive'>(null);
  const [plantArea, setPlantArea] = useState<string | undefined>();

  if (step === 'welcome') {
    return (
      <div className="flex flex-1 flex-col justify-between p-6">
        <div className="mt-16 text-center"><Leaf size={56} className="mx-auto text-garden-300" /><h1 className="mt-4 text-3xl font-bold text-white">Plant Dashboard</h1><p className="mt-2 text-garden-300">Everything you grow, from one pot to a food forest.</p></div>
        <div className="space-y-3">
          <button className="btn-primary w-full py-3 text-lg" onClick={() => setStep('where')}>Set up my garden</button>
          <button className="w-full py-3 text-garden-300 underline" onClick={() => setSheet('restore')}>I already have a garden</button>
        </div>
        {sheet === 'restore' && <RestoreSheet onClose={() => setSheet(null)} />}
      </div>
    );
  }
  if (step === 'where') {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto p-5">
        <h1 className="text-2xl font-bold text-white">Where is your garden?</h1>
        <p className="mb-4 mt-1 text-sm text-garden-300">Sets your Hardiness Zone and local weather. That’s all we need.</p>
        <LocationStep lookup={lookup} onChange={demo.setLoc} />
        <div className="mt-4"><label className="label" htmlFor="gn">Garden name</label><input id="gn" className="input" value={demo.name} onChange={e => demo.setName(e.target.value)} /></div>
        <button disabled={!demo.loc} className="btn-primary mt-6 w-full py-3 text-lg disabled:opacity-40" onClick={() => { setStep('app'); setTab('today'); }}>Open my garden</button>
      </div>
    );
  }

  const hasArea = demo.areas.length > 0, hasPlant = demo.plants.length > 0;
  const items: [boolean, string, string, () => void][] = [
    [true, 'Create your Garden', `Zone ${demo.loc?.zone}`, () => {}],
    [hasArea, 'Add your first Area', 'A bed, a pot, a greenhouse…', () => setSheet('area')],
    [hasPlant, 'Add your first Plant', hasArea ? 'Pick from the Plant Guides' : 'Needs an Area first', () => (hasArea ? (setPlantArea(undefined), setSheet('plant')) : setSheet('area'))],
    [demo.drive, 'Back up with Google Drive', 'Optional, recommended', () => setSheet('drive')],
  ];
  const checklist = (
    <div className="space-y-3 rounded-xl border border-garden-600 bg-garden-800 p-4">
      <div><div className="font-semibold text-white">Get started</div><div className="text-sm text-garden-300">{items.filter(i => i[0]).length} of {items.length} done</div></div>
      {items.map(([done, title, sub, act]) => (
        <button key={title} onClick={act} disabled={done} className="flex w-full items-center gap-3 text-left">
          {done ? <Check className="text-garden-300" size={22} /> : <Circle className="text-garden-400" size={22} />}
          <span className="flex-1"><span className={`block ${done ? 'text-garden-400 line-through' : 'font-medium text-white'}`}>{title}</span><span className="text-xs text-garden-300">{sub}</span></span>
        </button>
      ))}
    </div>
  );
  const today = (
    <div className="space-y-4">
      {!hasPlant && <><h1 className="text-2xl font-bold text-white">Today</h1>{checklist}<Empty title="Nothing due yet" body="Tasks appear here once you add Plants. Water, feed, harvest and inspect, one Area at a time." /></>}
      {hasPlant && <><TodayRows demo={demo} />{!demo.drive && checklist}</>}
    </div>
  );
  const garden = <GardenList demo={demo} onAddArea={() => setSheet('area')} onAddPlant={a => { setPlantArea(a); setSheet('plant'); }} emptyNoAreas={<Empty title="No Areas yet" body="An Area is a place in your Garden: a raised bed, a pot, a guild under the pear."><button className="btn-primary mt-2" onClick={() => setSheet('area')}>Add your first Area</button></Empty>} />;
  return (
    <>
      <AppShell tab={tab} setTab={setTab} demo={demo} today={today} garden={garden} />
      {sheet === 'area' && <Sheet title="New Area" onClose={() => setSheet(null)}><AreaForm onAdd={a => { demo.addArea(a); setSheet(null); }} /></Sheet>}
      {sheet === 'plant' && <Sheet title="Add a Plant" onClose={() => setSheet(null)}><PlantPicker areas={demo.areas} fixedAreaId={plantArea} onAdd={(g, a, f) => { demo.addPlant(g, a, f); setSheet(null); }} /></Sheet>}
      {sheet === 'drive' && <Sheet title="Back up" onClose={() => setSheet(null)}><DriveCard demo={demo} tone="plain" /></Sheet>}
    </>
  );
}
