// The unit model (issue #45): mass, volume and count, converting only within a group. US measures.
import { UNITS } from '../guides/constants';

export { UNITS };
export type Unit = (typeof UNITS)[number];
export type UnitGroup = 'mass' | 'volume' | 'count';

/** Each unit's group, and its size in that group's base unit: g, mL or one. */
const MEASURES: Record<Unit, [UnitGroup, number]> = {
  g: ['mass', 1],
  kg: ['mass', 1000],
  oz: ['mass', 28.349523125],
  lb: ['mass', 453.59237],
  mL: ['volume', 1],
  L: ['volume', 1000],
  tsp: ['volume', 4.92892159375],
  tbsp: ['volume', 14.78676478125],
  'fl oz': ['volume', 29.5735295625],
  cup: ['volume', 236.5882365],
  qt: ['volume', 946.352946],
  gal: ['volume', 3785.411784],
  each: ['count', 1],
};

export const unitGroup = (unit: Unit) => MEASURES[unit][0];

export const needsDensity = (from: Unit, to: Unit) =>
  [unitGroup(from), unitGroup(to)].sort().join() === 'mass,volume';

/** Grams per mL, from what one of a volume unit weighs. */
export function densityFrom(volume: Unit, weight: number, mass: Unit): number {
  return (weight * MEASURES[mass][1]) / MEASURES[volume][1];
}

/**
 * The amount in another unit, or null where it cannot be converted. A density, in g per mL, is
 * what takes it between mass and volume.
 */
export function convert(amount: number, from: Unit, to: Unit, density?: number): number | null {
  const [fromGroup, fromSize] = MEASURES[from];
  const [toGroup, toSize] = MEASURES[to];
  const base = amount * fromSize;
  if (fromGroup === toGroup) return base / toSize;
  if (!density || !needsDensity(from, to)) return null;
  return (fromGroup === 'volume' ? base * density : base / density) / toSize;
}

/** A density the way it is asked for and shown. */
export const gramsPerCup = (density: number) => density * MEASURES.cup[1];

/** Amounts are kept to 3 decimals. */
export const round3 = (amount: number) => Math.round((amount + Number.EPSILON) * 1000) / 1000;

const shown = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false });

/** At most 2 decimals. */
export const formatAmount = (amount: number) =>
  amount > 0 && amount < 0.005 ? '<0.01' : shown.format(amount);

/** Percent by weight, as on the label. */
export interface Npk {
  n: number;
  p: number;
  k: number;
}

const NPK = /^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*$/;

export function parseNpk(typed: string): Npk | null {
  const match = NPK.exec(typed);
  if (!match) return null;
  const [n, p, k] = match.slice(1).map(Number);
  return [n, p, k].every(value => value <= 100) ? { n, p, k } : null;
}

export const formatNpk = ({ n, p, k }: Npk) => `${n}-${p}-${k}`;
