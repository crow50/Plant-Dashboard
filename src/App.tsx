import { useSearchParams } from 'react-router-dom';
import FullScreen from './components/FullScreen';
import { useRecords, useStoreStatus } from './db/react';
import CreateGarden from './pages/CreateGarden';
import GardenHome from './pages/GardenHome';
import OnboardingPrototype from './pages/onboarding-prototype'; // PROTOTYPE (issue #55), remove with the hook below
import TodayPrototype from './pages/today-prototype'; // PROTOTYPE (issue #42), remove with the hook below

export default function App() {
  const status = useStoreStatus();
  const [garden] = useRecords('garden');
  const [params] = useSearchParams();

  // PROTOTYPE hooks: /?onboarding=A|B|C (issue #55) and /?variant=A|B|C (issue #42), dev only.
  if (!import.meta.env.PROD && params.has('onboarding')) return <OnboardingPrototype />;
  if (!import.meta.env.PROD && params.has('variant')) {
    return (
      <div className="p-4">
        <TodayPrototype />
      </div>
    );
  }

  if (status === 'update-required') return <UpdateRequired />;
  if (status === 'unavailable') return <StorageUnavailable />;

  return garden ? <GardenHome garden={garden} /> : <CreateGarden />;
}

export function UpdateRequired() {
  return (
    <FullScreen title="Update required">
      <p>Your Garden was saved by a newer version of the app.</p>
      <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
        Reload
      </button>
    </FullScreen>
  );
}

export function StorageUnavailable() {
  return (
    <FullScreen title="Storage unavailable">
      <p>The app can't open its database, so it can't keep your Garden.</p>
    </FullScreen>
  );
}
