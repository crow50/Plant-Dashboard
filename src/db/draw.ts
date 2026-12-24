// Feed and amend entries draw the Shed down (issue #77). Pure: Supplies in, changes out.
import { convert, round3, type Unit } from '../supplies/units';
import type { PlanContext } from './planners';
import type { Change, LogEntry, Supply } from './records';

export interface DrawInput {
  supplyId: string;
  /** What the owner typed, in `unit`. */
  amount: number;
  unit: Unit;
  /** For a whole Area: each Plant gets `amount`, or the Area as a whole gets it, shared out. */
  mode?: 'each' | 'whole';
}

/** Whether a kind of entry can draw: only feed and amend. */
export const drawsDown = (kind: string) => kind === 'feed' || kind === 'amend';

/** Whether a Supply can be drawn: tools and containers are counted by hand. */
export const drawable = (supply: Supply) => supply.category !== 'tool' && supply.category !== 'container';

/** A total shared across `count` Plants, to 3 decimals; the last takes the rounding. */
export function splitAmount(total: number, count: number): number[] {
  const share = round3(total / count);
  return [...Array<number>(count - 1).fill(share), round3(total - share * (count - 1))];
}

/** An amount in the Supply's stock unit, or null when it is in another group and there is no density. */
export const inStockUnit = (supply: Supply, amount: number, unit: Unit) => {
  const converted = convert(amount, unit, supply.unit, supply.density);
  return converted === null ? null : round3(converted);
};

/** The numbers for a preview: what would come off, and what would be left or short. */
export function previewDraw(supply: Supply, amount: number, unit: Unit) {
  const want = inStockUnit(supply, amount, unit);
  if (want === null) return null;
  const take = Math.min(want, supply.quantity);
  return { want, left: round3(supply.quantity - take), short: round3(want - take) };
}

/**
 * Adds the draw to the Log Entries `changes` already writes. One per Plant, in order; the Supply is
 * drawn once for the sum. A shortfall falls on the entries in that order.
 */
export function withDraw(changes: Change[], supplies: Supply[], draw: DrawInput, ctx: PlanContext): Change[] {
  const supply = supplies.find(s => s.id === draw.supplyId && !s.deletedAt);
  if (!supply) throw new Error('That Supply is not in the Shed');
  if (!drawable(supply)) throw new Error('Tools and containers are counted by hand, not drawn down');
  if (!(Number.isFinite(draw.amount) && draw.amount > 0)) throw new Error('An amount is a number above 0');

  const entries = changes.filter(c => c.store === 'logEntry' && 'put' in c).length;
  const typed = draw.mode === 'whole' ? splitAmount(draw.amount, entries) : Array<number>(entries).fill(draw.amount);
  let remaining = supply.quantity;
  let index = 0;
  const out = changes.map((change): Change => {
    if (change.store !== 'logEntry' || !('put' in change)) return change;
    const amount = typed[index++];
    const want = inStockUnit(supply, amount, draw.unit);
    if (want === null) throw new Error('That amount needs the Supply\'s density to convert: add one on its page');
    const take = Math.min(want, remaining);
    remaining = round3(remaining - take);
    const short = round3(want - take);
    const entry: LogEntry = {
      ...change.put,
      supplyId: supply.id,
      drawn: { amount, unit: draw.unit },
      stockDrawn: take,
      ...(short > 0 && { shortfall: short }),
    };
    return { store: 'logEntry', put: entry };
  });
  return [...out, { store: 'supply', put: { ...supply, quantity: remaining, updatedAt: ctx.now } }];
}

/** What came off each Supply by these entries, given back exactly. Entries that drew nothing are ignored. */
export function giveBack(supplies: Supply[], entries: LogEntry[], ctx: PlanContext): Change[] {
  const back = new Map<string, number>();
  for (const entry of entries) {
    if (entry.supplyId && entry.stockDrawn) back.set(entry.supplyId, (back.get(entry.supplyId) ?? 0) + entry.stockDrawn);
  }
  return [...back].flatMap(([id, amount]): Change[] => {
    const supply = supplies.find(s => s.id === id && !s.deletedAt);
    return supply ? [{ store: 'supply', put: { ...supply, quantity: round3(supply.quantity + amount), updatedAt: ctx.now } }] : [];
  });
}

/** The owner dismisses a shortfall note; the record stays. */
export function planDismissShortfall(entries: LogEntry[], id: string, ctx: PlanContext): Change[] {
  const entry = entries.find(e => e.id === id && !e.deletedAt);
  if (!entry?.shortfall) throw new Error('That entry has no shortfall');
  return [{ store: 'logEntry', put: { ...entry, shortfallDismissed: true, updatedAt: ctx.now } }];
}
