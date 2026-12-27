// Feeding suggestions (issue #78, rules from #49): worked out fresh each time, never stored. Pure.
import type { LogEntry, Plant, Supply } from '../db/records';
import type { EMPHASES } from '../guides/constants';
import type { GuideView } from '../plants/guides';
import { addDays } from '../scheduling/dates';
import { convert, formatAmount, round3, type Npk, type Unit } from '../supplies/units';

export type Emphasis = (typeof EMPHASES)[number];

/** A harvest count, not an amount: amounts are optional and in different groups. */
export const PRODUCING_HARVESTS = 3;
export const PRODUCING_DAYS = 30;

/** Whether a label (percent by weight) suits a kind of feed. A Supply can fit more than one. */
export function fits(npk: Npk | undefined, emphasis: Emphasis): boolean {
  if (!npk) return false;
  const { n, p, k } = npk;
  const largest = Math.max(n, p, k);
  const smallest = Math.min(n, p, k);
  switch (emphasis) {
    case 'nitrogen':
      return n > p && n > k;
    case 'phosphorus':
      return p > n && p > k;
    case 'potassium':
      return k > n && k > p;
    case 'balanced':
      return smallest > 0 && largest <= 2 * smallest;
    case 'low-nitrogen':
      return n <= Math.max(p, k) / 2;
  }
}

/** Three or more Harvest entries in the last 30 days. */
export function harvestsLately(entries: readonly LogEntry[], plantId: string, today: string): number {
  const since = addDays(today, -PRODUCING_DAYS);
  return entries.filter(e => !e.deletedAt && e.plantId === plantId && e.kind === 'harvest' && e.date > since && e.date <= today).length;
}
export const isProducing = (entries: readonly LogEntry[], plantId: string, today: string) =>
  harvestsLately(entries, plantId, today) >= PRODUCING_HARVESTS;

export interface Suggestion {
  emphasis: Emphasis;
  /** The guide's free-text note for this Stage. */
  note?: string;
  /** Fitting and in stock; null when nothing in the Shed fits. */
  supply: Supply | null;
  /** A fitting Supply that is empty: named with "restock", never drawn. */
  restock: Supply | null;
  /** Only once a person has reviewed the guide's feeding section. */
  amount?: { amount: number; unit: Unit };
  reason?: string;
  /** The amount was cut down to the guide's maximum rate. */
  clamped?: boolean;
  reviewed: boolean;
}

export interface Facts {
  plant: Plant;
  guide: GuideView;
  supplies: readonly Supply[];
  /** Recent Log Entries, at least a year back. */
  entries: readonly LogEntry[];
  today: string;
}

const fertilisers = (supplies: readonly Supply[]) => supplies.filter(s => !s.deletedAt && s.category === 'fertilizer');
const lastFeed = (entries: readonly LogEntry[]) =>
  entries.filter(e => !e.deletedAt && e.kind === 'feed' && e.supplyId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

/**
 * The Supply to suggest, among those that fit and are in stock: the one last used to feed this Plant,
 * else the one most recently used by any Plant, else the one with the most stock.
 */
export function pickSupply(candidates: readonly Supply[], plantId: string, entries: readonly LogEntry[]): Supply | null {
  if (candidates.length === 0) return null;
  const feeds = lastFeed(entries);
  const byId = (id: string | undefined) => candidates.find(s => s.id === id);
  return (
    byId(feeds.find(e => e.plantId === plantId && byId(e.supplyId))?.supplyId) ??
    byId(feeds.find(e => byId(e.supplyId))?.supplyId) ??
    [...candidates].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))[0]
  );
}

/** The suggestion for a feed Task, or null when the guide's plan has nothing for the Plant's Stage. */
export function suggestFeed({ plant, guide, supplies, entries, today }: Facts): Suggestion | null {
  const plan = guide.feedingPlan?.[plant.stage];
  if (!plan) return null;
  const fitting = fertilisers(supplies).filter(s => fits(s.npk, plan.emphasis));
  const supply = pickSupply(fitting.filter(s => s.quantity > 0), plant.id, entries);
  const restock = supply ? null : (fitting.find(s => s.quantity <= 0) ?? null);
  // The owner's own guide is theirs to vouch for; a built-in one needs a person's review stamp.
  const reviewed = guide.custom === true || guide.reviews.feeding !== null;
  const result: Suggestion = { emphasis: plan.emphasis, supply, restock, reviewed, ...(plan.note && { note: plan.note }) };
  if (!reviewed || !plan.amount) return result;

  const producing =
    isProducing(entries, plant.id, today) && (guide.feederClass === 'moderate' || guide.feederClass === 'heavy');
  let amount = producing ? plan.amount.max : plan.amount.min;
  if (producing) result.reason = `Picked ${harvestsLately(entries, plant.id, today)} times in ${PRODUCING_DAYS} days, so top of range`;
  // Clamps, never blocks.
  const cap = guide.maxRate ? convert(guide.maxRate.amount, guide.maxRate.unit, plan.amount.unit) : null;
  if (cap !== null && amount > cap) {
    amount = round3(cap);
    result.clamped = true;
  }
  result.amount = { amount, unit: plan.amount.unit };
  return result;
}

/** Whether a typed amount is above the guide's maximum rate (a warning, never a block). */
export function overMaxRate(guide: GuideView | undefined, amount: number, unit: Unit): boolean {
  if (!guide?.maxRate) return false;
  const cap = convert(guide.maxRate.amount, guide.maxRate.unit, unit);
  return cap !== null && amount > cap + 1e-9;
}

/** Whether two suggestions would write the same feed, for "Done rest". */
export const sameFeed = (a: Suggestion | null, b: Suggestion | null) =>
  a !== null &&
  b !== null &&
  a.supply?.id === b.supply?.id &&
  a.amount?.amount === b.amount?.amount &&
  a.amount?.unit === b.amount?.unit;

const LED: Record<Emphasis, string> = {
  nitrogen: 'a nitrogen-led feed',
  phosphorus: 'a phosphorus-led feed',
  potassium: 'a potassium-led feed',
  balanced: 'a balanced feed',
  'low-nitrogen': 'a low-nitrogen feed',
};

/** One line the owner can accept, change or ignore. Never stored (issue #78). */
export function hintText(s: Suggestion): string {
  const kind = LED[s.emphasis];
  const amount = s.amount ? `${formatAmount(s.amount.amount)} ${s.amount.unit}` : undefined;
  // The label ends in a colon when nothing stocked fits, so it never runs into the sentence ("Suggested Needs a balanced feed").
  if (s.supply) return `Suggested ${kind}: ${s.supply.name}${amount ? `, ${amount}` : ''}.`;
  if (s.restock) return `Suggested ${kind}: ${s.restock.name} fits but needs restock${amount ? ` (${amount})` : ''}.`;
  return `Suggested: ${kind}${amount ? ` (${amount})` : ''}.`;
}
