// Records with no Garden to show them, explained on setup rather than hidden behind it (issue #121).
import { useRecords } from '../db/react';

const counted = (count: number, one: string, many: string) =>
  count > 0 && `${count} ${count === 1 ? one : many}`;

export default function LeftoverData() {
  const areas = useRecords('area');
  const supplies = useRecords('supply');
  const plants = useRecords('plant');
  const found = [
    counted(areas.length, 'Area', 'Areas'),
    counted(plants.length, 'Plant', 'Plants'),
    counted(supplies.length, 'Supply', 'Supplies'),
  ].filter(Boolean);
  if (found.length === 0) return null;
  const one = areas.length + plants.length + supplies.length === 1;

  return (
    <section className="card w-full max-w-md space-y-2 p-6 text-sm text-garden-100">
      <h2 className="text-lg font-semibold text-white">Earlier data found</h2>
      <p>
        This device still holds {found.join(', ')}, but no Garden to show {one ? 'it' : 'them'} in.
      </p>
      <p>
        Set up a Garden below and {one ? 'it appears' : 'they appear'} in it. Restoring a backup
        replaces {one ? 'it' : 'them'}.
      </p>
    </section>
  );
}
