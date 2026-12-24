// The rain offer (issue #79): pure rules, so they are tested without a clock or a network.
import { addDays } from '../scheduling/dates';
import type { Day } from './forecast';

/** Rain that counts as a watering: one threshold for every guide (issue #59). */
export const RAIN_THRESHOLD_IN = 0.25;
/** Tomorrow's chance at which the quiet "rain likely" line shows. */
export const LIKELY_PERCENT = 50;

/** Today and yesterday are offered, once each: a day already counted or dismissed is not offered again. */
export function rainOffers(days: readonly Day[], today: string, handled: readonly string[]): Day[] {
  const offered = [addDays(today, -1), today];
  return days.filter(d => offered.includes(d.date) && d.rainIn >= RAIN_THRESHOLD_IN && !handled.includes(d.date));
}

/** "Rain likely tomorrow (70%)", or nothing. No button, and nothing is skipped because of it. */
export function likelyTomorrow(days: readonly Day[], today: string): number | undefined {
  const chance = days.find(d => d.date === addDays(today, 1))?.rainChance;
  return chance !== undefined && chance >= LIKELY_PERCENT ? chance : undefined;
}

const KEY = 'plant-dashboard:rain-handled';

export function loadHandled(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((d): d is string => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

/** Remembers a day as handled (counted or dismissed); old days are forgotten. */
export function markHandled(date: string, today: string): string[] {
  const kept = [...loadHandled().filter(d => d >= addDays(today, -10)), date];
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Without it the offer can come back; that is all.
  }
  return kept;
}

/** Takes a day back off the list, so an undone count can be offered again. */
export function unmarkHandled(date: string): string[] {
  const kept = loadHandled().filter(d => d !== date);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Without it the offer stays hidden for the day; that is all.
  }
  return kept;
}
