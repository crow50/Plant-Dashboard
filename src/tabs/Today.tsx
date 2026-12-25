import { Link } from 'react-router-dom';
import BackupBanner from '../backup/BackupBanner';
import { useRecords } from '../db/react';
import TodayWalk from '../today/TodayWalk';

// Today: the backup prompt, then "Walk the garden" (issue #75), then the zone prompt, which is asked once and
// waits below the walk so a small screen opens on the walk (issue #179).
export default function Today() {
  const [garden] = useRecords('garden');

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold text-white">Today</h1>
      <BackupBanner />
      <TodayWalk />
      {garden && !garden.hardinessZone && (
        <div className="card space-y-2 p-3">
          <p className="text-garden-100">Your Garden has no Hardiness Zone yet.</p>
          <Link to="/garden" state={{ editGarden: true }} className="btn-primary inline-block">
            Set your zone
          </Link>
        </div>
      )}
    </section>
  );
}
