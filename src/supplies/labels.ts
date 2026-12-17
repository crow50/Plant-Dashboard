// How the Shed words things.
import type { Supply, SupplyCategory } from '../db/records';
import { convert, formatAmount, type Unit } from './units';

export const CATEGORY_LABELS: Record<SupplyCategory, string> = {
  fertilizer: 'Fertilizer',
  soil: 'Soil and media',
  amendment: 'Amendment',
  pesticide: 'Pest control',
  tool: 'Tool',
  container: 'Container',
  other: 'Other',
};

export const amountOf = (amount: number, unit: Unit) => `${formatAmount(amount)} ${unit}`;

export const stockOf = ({ quantity, unit }: Supply) => amountOf(quantity, unit);

export const densityText = (density: number) =>
  `1 cup weighs ${amountOf(convert(1, 'cup', 'g', density)!, 'g')}`;
