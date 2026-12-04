// PROTOTYPE (throwaway), variant B: "Guided to first Plant".
// A four-step wizard that does not end until there is a Garden, an Area and (optionally) a Plant, so Today is
// useful the moment setup finishes. Every step after location can be skipped. Drive is the last step.
import { useState } from 'react';
import { Leaf } from 'lucide-react';
import { useDemo, type LookupMode } from './data';
import { AppShell, AreaForm, DriveCard, Dots, Empty, GardenList, LocationStep, PlantPicker, RestoreSheet, Sheet, TodayRows, type Tab } from './shared';

type Step = 'welcome' | 'where' | 'area' | 'plant' | 'backup' | 'app';
const ORDER: Step[] = ['where', 'area', 'plant', 'backup'];

export default function VariantB({ lookup }: { lookup: LookupMode }) {
  const demo = useDemo();
  const [step, setStep] = useState<Step>('welcome');
  const [tab, setTab] = useState<Tab>('today');
  const [restore, setRestore] = useState(false);
  const [sheet, setSheet] = useState<null | 'area' | 'plant'>(null);
  const [plantArea, setPlantArea] = useState<string | undefined>();
  const [added, setAdded] = useState<string | null>(null);
  const next = () => setStep(ORDER[ORDER.indexOf(step as never) + 1] ?? 'app');

  if (step === 'welcome') {
    return (
      <div className="flex flex-1 flex-col justify-between p-6">
        <div className="mt-16 text-center"><Leaf size={56} className="mx-auto text-garden-300" /><h1 className="mt-4 text-3xl font-bold text-white">Plant Dashboard</h1><p className="mt-2 text-garden-300">Four quick steps and you’ll have your first Task.</p></div>
        <div className="space-y-3">
          <button className="btn-primary w-full py-3 text-lg" onClick={() => setStep('where')}>Let’s start</button>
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
          {step === 'where' && <><h1 className="text-2xl font-bold text-white">Where is your garden?</h1><p className="mb-4 mt-1 text-sm text-garden-300">Sets your Hardiness Zone and local weather.</p><LocationStep lookup={lookup} onChange={demo.setLoc} /><div className="mt-4"><label className="label" htmlFor="gn">Garden name</label><input id="gn" className="input" value={demo.name} onChange={e => demo.setName(e.target.value)} /></div></>}
          {step === 'area' && <><h1 className="text-2xl font-bold text-white">Add your first Area</h1><p className="mb-4 mt-1 text-sm text-garden-300">An Area is a place in your Garden where Plants live. You can add more later.</p>{demo.areas.length === 0 ? <AreaForm onAdd={a => { demo.addArea(a); }} submitLabel="Add this Area" /> : <div className="rounded-xl bg-garden-800 p-4 text-white">✓ {demo.areas[0].name} added</div>}</>}
          {step === 'plant' && <><h1 className="text-2xl font-bold text-white">What’s growing in {demo.areas[0]?.name ?? 'it'}?</h1><p className="mb-4 mt-1 text-sm text-garden-300">Pick one Plant to start. Its first Task appears on Today.</p>{added ? <div className="rounded-xl bg-garden-800 p-4 text-white">✓ {added} added. Add another from the Garden tab any time.</div> : <PlantPicker areas={demo.areas} fixedAreaId={demo.areas[0]?.id} onAdd={(g, a, f) => { demo.addPlant(g, a, f); setAdded(g.name); }} />}</>}
          {step === 'backup' && <><h1 className="text-2xl font-bold text-white">Keep it safe</h1><p className="mb-4 mt-1 text-sm text-garden-300">Your garden lives on this phone. A backup means a lost or new phone isn’t a lost garden.</p><DriveCard demo={demo} /></>}
        </div>
        <div className="flex gap-3 pt-3">
          {step !== 'where' && !(step === 'area' && demo.areas.length) && !(step === 'plant' && added) && step !== 'backup' && <button className="btn-secondary flex-1 py-3" onClick={next}>Skip</button>}
          {step === 'backup' && !demo.drive && <button className="btn-secondary flex-1 py-3" onClick={next}>Not now</button>}
          <button className="btn-primary flex-1 py-3 disabled:opacity-40" disabled={(step === 'where' && !demo.loc) || (step === 'area' && !demo.areas.length) || (step === 'plant' && !added)} onClick={next}>{step === 'backup' ? 'Open my garden' : 'Continue'}</button>
        </div>
      </div>
    );
  }

  const today = demo.plants.length ? <TodayRows demo={demo} /> : <div className="space-y-3"><h1 className="text-2xl font-bold text-white">Today</h1><Empty title="Nothing due yet" body="You skipped adding a Plant. Add one and its first Task shows up here."><button className="btn-primary mt-2" onClick={() => { setPlantArea(undefined); setSheet(demo.areas.length ? 'plant' : 'area'); }}>Add a Plant</button></Empty></div>;
  const garden = <GardenList demo={demo} onAddArea={() => setSheet('area')} onAddPlant={a => { setPlantArea(a); setSheet('plant'); }} emptyNoAreas={<Empty title="No Areas yet" body="You skipped this step. Plants live in Areas, so add one first."><button className="btn-primary mt-2" onClick={() => setSheet('area')}>Add an Area</button></Empty>} />;
  return (
    <>
      <AppShell tab={tab} setTab={setTab} demo={demo} today={today} garden={garden} />
      {sheet === 'area' && <Sheet title="New Area" onClose={() => setSheet(null)}><AreaForm onAdd={a => { demo.addArea(a); setSheet(null); }} /></Sheet>}
      {sheet === 'plant' && <Sheet title="Add a Plant" onClose={() => setSheet(null)}><PlantPicker areas={demo.areas} fixedAreaId={plantArea} onAdd={(g, a, f) => { demo.addPlant(g, a, f); setSheet(null); }} /></Sheet>}
    </>
  );
}
