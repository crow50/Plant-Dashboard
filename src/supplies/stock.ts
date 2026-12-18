// What a Supply's stock does under each command, shared by the planners and the previews on screen
// so that what is shown is what gets saved.
import type { Supply, SupplyCategory } from '../db/records';
import { convert, round3, type Unit } from './units';

interface Category {
  label: string;
  /** Only what goes on or into the soil carries an N-P-K label. */
  hasNpk: boolean;
  /** What a new one is counted in until the owner picks. */
  unit: Unit;
}

export const CATEGORIES: Record<SupplyCategory, Category> = {
  fertilizer: { label: 'Fertilizer', hasNpk: true, unit: 'lb' },
  soil: { label: 'Soil and media', hasNpk: true, unit: 'lb' },
  amendment: { label: 'Amendment', hasNpk: true, unit: 'lb' },
  pesticide: { label: 'Pest control', hasNpk: false, unit: 'lb' },
  tool: { label: 'Tool', hasNpk: false, unit: 'each' },
  container: { label: 'Container', hasNpk: false, unit: 'each' },
  other: { label: 'Other', hasNpk: false, unit: 'lb' },
};

export const needsRestock = ({ quantity }: Supply) => quantity <= 0;

/** Low but not out: at or under the owner's threshold. */
export const isLow = (supply: Supply) =>
  !needsRestock(supply) &&
  supply.lowStockThreshold !== undefined &&
  supply.quantity <= supply.lowStockThreshold;

/** The stock after adding an amount, or null when its unit is from another group. */
export function restocked(supply: Supply, amount: number, unit: Unit) {
  // Without a density, so only within the group.
  const added = convert(amount, unit, supply.unit);
  return added === null ? null : round3(supply.quantity + added);
}

export interface UnitChange {
  unit: Unit;
  /** 'wrong-unit' keeps the numbers: the unit was picked wrongly. */
  how: 'convert' | 'wrong-unit';
  /** Asked for when converting between mass and volume and the Supply has none. */
  density?: number;
}

/** The stock and threshold in the new unit, or null when they cannot be converted. */
export function inNewUnit(supply: Supply, { unit, how, density = supply.density }: UnitChange) {
  const { quantity, lowStockThreshold } = supply;
  const toNewUnit = (amount: number) => {
    if (how === 'wrong-unit') return amount;
    const converted = convert(amount, supply.unit, unit, density);
    return converted === null ? null : round3(converted);
  };
  const nextQuantity = toNewUnit(quantity);
  if (nextQuantity === null) return null;
  return {
    quantity: nextQuantity,
    ...(lowStockThreshold !== undefined && { lowStockThreshold: toNewUnit(lowStockThreshold)! }),
  };
}
