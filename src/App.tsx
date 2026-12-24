import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AreaPage, EditAreaPage, NewAreaPage } from './areas/AreaPages';
import ImportNotice from './backup/ImportNotice';
import { EditSupplyPage, NewSupplyPage, SupplyPage } from './supplies/SupplyPages';
import FullScreen from './components/FullScreen';
import Layout from './components/Layout';
import UpdateBanner from './components/UpdateBanner';
import { useRecords, useStoreStatus } from './db/react';
import CreateGarden from './pages/CreateGarden';
import OnboardingPrototype from './pages/onboarding-prototype'; // PROTOTYPE (issue #55), remove with the hook below
import TodayPrototype from './pages/today-prototype'; // PROTOTYPE (issue #42), remove with the hook below
import AddPlantPage from './plants/AddPlantPage';
import PlantPage from './plants/PlantPage';
import { reloadIntoNewest } from './pwa/update';
import GardenTab from './tabs/Garden';
import SettingsTab from './tabs/Settings';
import Shed from './tabs/Shed';
import Today from './tabs/Today';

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

  return (
    <>
      {garden ? (
        <Layout>
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/garden" element={<GardenTab garden={garden} />} />
            <Route path="/garden/areas/new" element={<NewAreaPage />} />
            <Route path="/garden/areas/:areaId" element={<AreaPage />} />
            <Route path="/garden/areas/:areaId/edit" element={<EditAreaPage />} />
            <Route path="/plants/new" element={<AddPlantPage />} />
            <Route path="/plants/:plantId" element={<PlantPage />} />
            <Route path="/shed" element={<Shed />} />
            <Route path="/shed/new" element={<NewSupplyPage />} />
            <Route path="/shed/:supplyId" element={<SupplyPage />} />
            <Route path="/shed/:supplyId/edit" element={<EditSupplyPage />} />
            <Route path="/settings" element={<SettingsTab />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      ) : (
        <CreateGarden />
      )}
      <UpdateBanner />
      <ImportNotice />
    </>
  );
}

export function UpdateRequired() {
  return (
    <FullScreen title="Update required">
      <p>Your Garden was saved by a newer version of the app.</p>
      <button type="button" className="btn-primary" onClick={() => void reloadIntoNewest()}>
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
