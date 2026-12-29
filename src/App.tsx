import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AreaPage, EditAreaPage, NewAreaPage } from './areas/AreaPages';
import { EditSoilTestPage, NewSoilTestPage } from './areas/SoilTests';
import ImportNotice from './backup/ImportNotice';
import { EditSupplyPage, NewSupplyPage, SupplyPage } from './supplies/SupplyPages';
import FullScreen from './components/FullScreen';
import Layout from './components/Layout';
import UpdateBanner from './components/UpdateBanner';
import { useRecords, useStoreStatus } from './db/react';
import CreateGarden from './pages/CreateGarden';
import ForAgentsPage from './pages/ForAgentsPage';
import AddPlantPage from './plants/AddPlantPage';
import { NewCustomGuidePage } from './plants/CustomGuidePages';
import GuidePage from './plants/GuidePage';
import GuidesPage from './plants/GuidesPage';
import PlantPage from './plants/PlantPage';
import ReloadButton from './components/ReloadButton';
import { reloading } from './pwa/update';
import { reloadingText } from './pwa/reloadingText';
import SyncCallback from './sync/SyncCallback';
import GardenTab from './tabs/Garden';
import SettingsTab from './tabs/Settings';
import Shed from './tabs/Shed';
import Today from './tabs/Today';

export default function App() {
  const status = useStoreStatus();
  const [garden] = useRecords('garden');

  const { pathname } = useLocation();

  if (status === 'update-required') return <UpdateRequired />;
  if (status === 'unavailable') return <StorageUnavailable />;
  // Where Google sends the person back to. Outside the Garden's routes: a fresh install has no Garden yet (issue #84).
  if (pathname === '/sync/callback') return <SyncCallback />;
  // Public, and about no Garden: someone setting up an agent has none (issue #282).
  if (pathname === '/for-agents') return <ForAgentsPage />;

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
            <Route path="/garden/areas/:areaId/soil/new" element={<NewSoilTestPage />} />
            <Route path="/garden/areas/:areaId/soil/:testId" element={<EditSoilTestPage />} />
            <Route path="/plants/new" element={<AddPlantPage />} />
            <Route path="/guides" element={<GuidesPage />} />
            <Route path="/guides/new" element={<NewCustomGuidePage />} />
            <Route path="/guides/:guideId" element={<GuidePage />} />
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
  const state = reloading.useValue();
  return (
    <FullScreen title="Update required">
      <p>Your Garden was saved by a newer version of the app.</p>
      <ReloadButton />
      <p role="status" className="text-sm text-garden-200">
        {state === 'idle' ? '' : reloadingText[state]}
      </p>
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
