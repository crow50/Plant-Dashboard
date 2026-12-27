// What truth finding wants looked at before a section is signed off (issue #106). It never blocks a stamp.
import { guideChecks } from 'virtual:guide-checks';
import type { Check, ReviewSection } from '../guides/truth/review';
import { guideById, words } from './guides';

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

export default function SourceCheck({ guideId, section }: { guideId: string; section: ReviewSection }) {
  const review = guideChecks[guideId];
  const checks = review?.checks[section] ?? [];
  if (checks.length === 0) {
    // Companions are compared from the guides themselves; the rest only where claims were recorded.
    if (section === 'companions') return null;
    return (
      <p className="text-sm text-garden-300">
        {review?.compared ? 'Source check: nothing flagged here.' : 'Source check: no claims recorded for this guide yet.'}
      </p>
    );
  }
  return (
    <section className="space-y-2 rounded-lg border border-amber-400/60 p-3 text-sm text-garden-100" aria-label="Source check">
      <h3 className="font-semibold text-amber-200">Source check: {checks.length} to look at</h3>
      <ul className="space-y-2">
        {checks.map(c => (
          <li key={c.field}>
            <span className="font-medium">{words(label(c.field))}</span>
            <span className="block">{why(c)}</span>
            {c.said.map(s => (
              <span key={s.name} className="block text-garden-300">
                {s.name}: {s.value}
              </span>
            ))}
          </li>
        ))}
      </ul>
      <p className="text-garden-300">A flag does not stop you signing off.</p>
    </section>
  );
}
