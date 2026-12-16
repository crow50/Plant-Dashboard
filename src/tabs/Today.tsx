import { Link } from 'react-router-dom';
import BackupBanner from '../backup/BackupBanner';

// Placeholder until the Today view (#75).
export default function Today() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold text-white">Today</h1>
      <BackupBanner />
      <p className="text-garden-200">Add Plants to your Areas and their Tasks appear here.</p>
      <Link to="/garden" className="btn-secondary inline-block">
        Go to Garden
      </Link>
    </section>
  );
}
