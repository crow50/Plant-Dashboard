import { Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { useApp } from './context/AppContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Garden from './pages/Garden';
import PlantDetail from './pages/PlantDetail';
import AddEditPlant from './pages/AddEditPlant';
import Shed from './pages/Shed';
import Greenhouse from './pages/Greenhouse';
import Settings from './pages/Settings';
import Setup from './pages/Setup';
import OnboardingPrototype from './pages/onboarding-prototype'; // PROTOTYPE (issue #55), remove with the hook below

export default function App() {
  const { state } = useApp();
  const [params] = useSearchParams();

  // PROTOTYPE hook (issue #55): /?onboarding=A|B|C shows the throwaway setup variants.
  if (!import.meta.env.PROD && params.has('onboarding')) return <OnboardingPrototype />;

  if (!state.profile) {
    return <Setup />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/garden" element={<Garden />} />
        <Route path="/garden/plant/:id" element={<PlantDetail />} />
        <Route path="/garden/add" element={<AddEditPlant />} />
        <Route path="/garden/edit/:id" element={<AddEditPlant />} />
        <Route path="/shed" element={<Shed />} />
        <Route path="/garden-center" element={<Greenhouse />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
}
