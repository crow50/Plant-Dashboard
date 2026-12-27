// What truth finding wants looked at before a section is signed off (issue #106). It never blocks a stamp.
// Each flagged fact carries a small marker; tapping it opens why, and what each source said, right under the fact.
import { TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { guideChecks } from 'virtual:guide-checks';
import type { Check, ReviewSection } from '../guides/truth/review';
import { guideById, words } from './guides';
import { checksFor, placed, type Shown } from './sourceChecks';

const LABELS: Record<string, string> = {
  spacing: 'Spacing (inches)',
  'soilPh.min': 'Soil pH, lowest',
  'soilPh.max': 'Soil pH, highest',
  'zones.min': 'Coldest Hardiness Zone',
  'zones.max': 'Warmest Hardiness Zone',
  minTempF: 'Lowest temperature (°F)',
  chillHours: 'Chill hours',
  sun: 'Sun',
  lifecycle: 'Lifecycle',
  'tasks.water.everyDays': 'Days between waterings',
  'tasks.water.byStage.dormant': 'Days between waterings while dormant',
  'tasks.feed.everyDays': 'Days between feeds',
  'tasks.harvest.everyDays': 'Days between harvests',
  'feed.timing': 'When to feed',
  'maxRate.amount': 'Most feed at once',
  'plantingWindows.0.months': 'Planting months',
  'plantingWindows.1.months': 'Second planting months',
  'toxicity.people.status': 'Toxicity to people',
  'toxicity.pets.status': 'Toxicity to pets',
  'daysToMaturity.min': 'Days to maturity, fewest',
  'daysToMaturity.max': 'Days to maturity, most',
};

const label = (field: string) => {
  if (!field.startsWith('neighbour:')) return LABELS[field] ?? field;
  const other = field.slice('neighbour:'.length);
  return `Neighbour: ${guideById(other)?.name ?? other}`;
};

function why({ flags, field, guide, pick, said }: Check): string {
  if (field.startsWith('neighbour:')) return 'The sources do not agree.';
  if (flags.includes('no-source')) return 'No source read speaks to this.';
  const parts = [];
  if (flags.includes('differs-from-guide')) parts.push(`The guide says ${guide}; the weighted sources say ${pick}.`);
  if (flags.includes('tied')) parts.push('The sources are evenly split.');
  else if (flags.includes('low-support')) parts.push('The sources are far apart.');
  if (flags.includes('single-source')) parts.push(said.length ? 'Only one source speaks to this.' : '');
  return parts.filter(Boolean).join(' ');
}

function Detail({ check }: { check: Check }) {
  return (
    <span className="block">
      <span className="block font-medium">{words(label(check.field))}</span>
      <span className="block">{why(check)}</span>
      {check.said.map(s => (
        <span key={s.name} className="block text-garden-300">
          {s.name}: {s.value}
        </span>
      ))}
    </span>
  );
}

/** A small marker beside a flagged fact, which opens its own detail right under it. Nothing when the fact has no flag. */
export function Flag({ guideId, slot }: { guideId: string; slot: string }) {
  const checks = checksFor(guideId, slot);
  const [open, setOpen] = useState(false);
  const id = useId();
  if (checks.length === 0) return null;
  return (
    <>
      <FlagButton checks={checks} open={open} panelId={id} onToggle={() => setOpen(now => !now)} />
      {open && <FlagPanel id={id} checks={checks} />}
    </>
  );
}

/** Flags no fact on the page shows, each with its own label, so none is lost. */
export function OtherFlags({ guideId, section, shown }: { guideId: string; section: ReviewSection; shown: Shown }) {
  const checks = (guideChecks[guideId]?.checks[section] ?? []).filter(c => !placed(c.field, shown));
  if (checks.length === 0) return null;
  return (
    <div className="space-y-1 text-sm text-garden-200">
      <p className="font-medium text-garden-100">Also flagged</p>
      <ul className="space-y-1">
        {checks.map(c => (
          <li key={c.field}>
            {words(label(c.field))}
            <Marker checks={[c]} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Flags no fact on the page shows get a marker too, with the detail under their line. */
function Marker({ checks }: { checks: Check[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <FlagButton checks={checks} open={open} panelId={id} onToggle={() => setOpen(now => !now)} />
      {open && <FlagPanel id={id} checks={checks} />}
    </>
  );
}

/** The marker. The picture is small; the touch target is 44 px, drawn over the line's own height so a row does not grow. */
export function FlagButton({ checks, open, panelId, onToggle }: { checks: Check[]; open: boolean; panelId: string; onToggle: () => void }) {
  const names = checks.map(c => words(label(c.field))).join(', ');
  return (
    <button
      type="button"
      className="-my-3.5 ml-1 inline-flex h-11 w-11 items-center justify-center rounded-lg align-middle text-amber-200"
      aria-label={`Source check: ${names}`}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
    >
      <TriangleAlert size={16} aria-hidden />
    </button>
  );
}

/** Why a fact is flagged, and what each source said. */
export function FlagPanel({ id, checks, className = '' }: { id: string; checks: Check[]; className?: string }) {
  return (
    <span id={id} className={`mt-2 block space-y-2 rounded-lg border border-amber-400/60 p-2 text-sm font-normal text-garden-100 ${className}`}>
      {checks.map(c => (
        <Detail key={c.field} check={c} />
      ))}
    </span>
  );
}
