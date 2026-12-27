// Setup (issue #55): the Garden's name and location, then its starter Areas. The first screen also
// offers getting an earlier Garden back.
import { useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ImportBackup from '../backup/ImportBackup';
import GardenForm from '../components/GardenForm';
import LeftoverData from '../components/LeftoverData';
import OldDataDownload from '../components/OldDataDownload';
import { useGardenStore, useRecords } from '../db/react';
import type { NewArea, NewGarden } from '../db/planners';
import { requestPersistence } from '../pwa/storage';
import StarterAreas, { type AreaChoice } from '../setup/StarterAreas';
import RestoreFromDrive from '../sync/RestoreFromDrive';

const scrollToTop = () => {
  document.documentElement.scrollTop = 0;
};

export default function CreateGarden() {
  const store = useGardenStore();
  const navigate = useNavigate();
  const [skipping, setSkipping] = useState(false);
  const [skipFailed, setSkipFailed] = useState(false);

  // Areas left without a Garden come back with it, so none are proposed on top of them.
  const hasAreas = useRecords('area').length > 0;
  const [draft, setDraft] = useState<NewGarden | null>(null);
  const [choosingAreas, setChoosingAreas] = useState(false);
  const [choice, setChoice] = useState<AreaChoice>({ scale: null, unticked: [] });

  // Each step, and the page that follows setup, starts at its top rather than where this one was.
  useLayoutEffect(() => {
    scrollToTop();
    return scrollToTop;
  }, [choosingAreas]);

  async function create(garden: NewGarden, areas: NewArea[] = []) {
    await store.createGarden(garden, areas);
    navigate('/garden', { replace: true });
    // Not awaited: some browsers ask the owner, and the Garden is already saved.
    void requestPersistence();
  }

  /** A Garden with no zone yet, which Today then asks for. */
  async function skip() {
    setSkipping(true);
    setSkipFailed(false);
    try {
      await store.createGarden({ name: 'My Garden', hardinessZone: '' });
      navigate('/', { replace: true });
      void requestPersistence();
    } catch (error) {
      console.error(error);
      setSkipFailed(true);
      setSkipping(false);
    }
  }

  if (choosingAreas && draft) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
        <StarterAreas
          choice={choice}
          onChoice={setChoice}
          onCreate={areas => create(draft, areas)}
          onBack={() => setChoosingAreas(false)}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-5 px-4 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
      <header className="flex flex-col items-center gap-2 text-center">
        <img src="/icon.svg" alt="" width="72" height="72" className="rounded-2xl shadow-lg" />
        <p className="text-2xl font-bold text-white">Plant Dashboard</p>
        <p className="text-sm text-garden-200">Keep track of everything you grow and care for.</p>
      </header>
      <LeftoverData />
      <GardenForm
        title="Set up your Garden"
        submitLabel={hasAreas ? 'Create Garden' : 'Next'}
        initial={draft ?? { name: 'My Garden', hardinessZone: '' }}
        onSave={async garden => {
          if (hasAreas) return create(garden);
          setDraft(garden);
          setChoosingAreas(true);
        }}
      >
        <button
          type="button"
          className="block w-full py-1 text-sm text-garden-300 underline"
          disabled={skipping}
          onClick={() => void skip()}
        >
          Skip for now
        </button>
        {skipFailed && (
          <p role="alert" className="text-sm text-red-300">
            Couldn't save, nothing changed.
          </p>
        )}
      </GardenForm>
      <section className="space-y-3 border-t border-garden-700 pt-5">
        <h2 className="text-lg font-semibold text-white">I already have a Garden</h2>
        <p className="text-sm text-garden-200">
          Get it back from your Google Drive if you synced it, or from a backup: a plant-dashboard file made by Export, usually in Downloads.
        </p>
        <RestoreFromDrive />
        <ImportBackup label="Restore from a backup file" />
      </section>
      <OldDataDownload />
    </main>
  );
}
