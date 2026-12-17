// How the Shed words things.
import type { Supply } from '../db/records';
import { formatAmount, gramsPerCup, type Unit } from './units';

export const amountOf = (amount: number, unit: Unit) => `${formatAmount(amount)} ${unit}`;

export const stockOf = ({ quantity, unit }: Supply) => amountOf(quantity, unit);

export const densityText = (density: number) =>
  `1 cup weighs ${amountOf(gramsPerCup(density), 'g')}`;
