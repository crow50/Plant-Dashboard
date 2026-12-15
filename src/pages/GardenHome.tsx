// Placeholder home until the tab bar (#64) and Areas (#67) arrive.
import OldDataDownload from '../components/OldDataDownload';
import type { Garden } from '../db/records';

export default function GardenHome({ garden }: { garden: Garden }) {
  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <section className="card p-6">
        <h1 className="text-2xl font-semibold text-white">{garden.name}</h1>
        <p className="text-garden-200">Hardiness Zone {garden.hardinessZone}</p>
      </section>
      <p className="text-sm text-garden-300">Areas and Plants are not built yet.</p>
      <OldDataDownload />
    </main>
  );
}
