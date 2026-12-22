import { Link } from 'react-router-dom';
import BackupBanner from '../backup/BackupBanner';
import { useRecords } from '../db/react';

// Placeholder until the Today view (#75).
export default function Today() {
  const [garden] = useRecords('garden');

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold text-white">Today</h1>
      <BackupBanner />
      {garden && !garden.hardinessZone && (
        <div className="card space-y-2 p-3">
          <p className="text-garden-100">Your Garden has no Hardiness Zone yet.</p>
          <Link to="/garden" state={{ editGarden: true }} className="btn-primary inline-block">
            Set your zone
          </Link>
        </div>
      )}
      <p className="text-garden-200">Add Plants to your Areas and their Tasks appear here.</p>
      <Link to="/garden" className="btn-secondary inline-block">
        Go to Garden
      </Link>
    </section>
  );
}
