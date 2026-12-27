// Cold alerts (issue #80, rules from #59): pure, so they are tested without a clock or a network.
import { shelteredFor } from '../areas/areas';
import type { Area, Plant } from '../db/records';
import { addDays, toLocalDate } from '../scheduling/dates';
import type { Hour } from './forecast';

/** Watch when the low is within this many degrees above a Plant's limit. */
export const WATCH_MARGIN_F = 4;
/** Tonight, tomorrow night, the night after. */
export const NIGHTS = 3;
/** The night of date D runs from 6 PM on D to 9 AM the next morning, local time (issue #244). */
export const NIGHT_FROM_HOUR = 18;
export const NIGHT_TO_HOUR = 9;

export type Level = 'watch' | 'danger';

export interface AtRisk {
  plant: Plant;
  area: Area;
  /** The guide's lowest safe temperature. */
  limitF: number;
}

export interface NightAlert {
  /** The date whose evening starts the night. */
  date: string;
  lowF: number;
  level: Level;
  /** Grouped by Area, in the order the Areas first appear. */
  byArea: { area: Area; plants: AtRisk[] }[];
}

export interface ColdResult {
  /** The night "tonight" means: before 9 AM, the one that began yesterday evening. */
  tonight: string;
  /** Danger nights first, then by date. */
  alerts: NightAlert[];
  /** Plants that could be hurt by cold but whose guide gives no limit. */
  noLimit: number;
}

/** What a Plant needs to be judged: nothing is guessed for a Plant with no guide or no limit. */
export type LimitOf = (plant: Plant) => number | undefined;

const levelFor = (lowF: number, limitF: number): Level | undefined =>
  lowF <= limitF ? 'danger' : lowF <= limitF + WATCH_MARGIN_F ? 'watch' : undefined;

const pad = (n: number) => String(n).padStart(2, '0');

/** Before 9 AM the night that began yesterday evening is not over, so it is still "tonight". */
export function tonightOf(now: Date): string {
  const today = toLocalDate(now);
  return now.getHours() < NIGHT_TO_HOUR ? addDays(today, -1) : today;
}

/** The lowest temperature still ahead in the night of `date`; the hour in progress counts. */
export function nightLow(hours: readonly Hour[], date: string, now: Date): number | undefined {
  const start = `${date}T${pad(NIGHT_FROM_HOUR)}:00`;
  const end = `${addDays(date, 1)}T${pad(NIGHT_TO_HOUR)}:00`;
  const thisHour = `${toLocalDate(now)}T${pad(now.getHours())}:00`;
  const from = thisHour > start ? thisHour : start;
  const temps = hours.filter(h => h.time >= from && h.time <= end).map(h => h.tempF);
  return temps.length ? Math.min(...temps) : undefined;
}

/**
 * The next three nights against each Plant's limit. Left out: removed and Dormant Plants, and Plants in a
 * Sheltered Area, or in a sheltered container. A Plant with no limit is counted, never alerted.
 */
export function coldAlerts(hours: readonly Hour[], now: Date, plants: readonly Plant[], areas: readonly Area[], limitOf: LimitOf): ColdResult {
  const exposed = plants.flatMap(plant => {
    const area = areas.find(a => a.id === plant.areaId && !a.deletedAt);
    return !plant.removedOn && !plant.deletedAt && plant.stage !== 'dormant' && area && !shelteredFor(plant, area) ? [{ plant, area }] : [];
  });
  const withLimit = exposed.flatMap(e => {
    const limitF = limitOf(e.plant);
    return limitF === undefined ? [] : [{ ...e, limitF }];
  });

  const tonight = tonightOf(now);
  const alerts: NightAlert[] = [];
  for (let n = 0; n < NIGHTS; n++) {
    const date = addDays(tonight, n);
    const low = nightLow(hours, date, now);
    if (low === undefined) continue;
    const hit = withLimit.flatMap(e => {
      const level = levelFor(low, e.limitF);
      return level ? [{ ...e, level }] : [];
    });
    if (hit.length === 0) continue;
    const byArea: NightAlert['byArea'] = [];
    for (const { plant, area, limitF } of hit) {
      const group = byArea.find(g => g.area.id === area.id) ?? byArea[byArea.push({ area, plants: [] }) - 1];
      group.plants.push({ plant, area, limitF });
    }
    alerts.push({ date, lowF: low, level: hit.some(h => h.level === 'danger') ? 'danger' : 'watch', byArea });
  }
  alerts.sort((a, b) => Number(b.level === 'danger') - Number(a.level === 'danger') || a.date.localeCompare(b.date));
  return { tonight, alerts, noLimit: exposed.length - withLimit.length };
}

// Not the key used before nights ran evening to morning: a date meant a different night then.
const KEY = 'plant-dashboard:cold-dismissed-night';
type Dismissed = Record<string, Level>;

export function loadDismissed(): Dismissed {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Dismissed) : {};
  } catch {
    return {};
  }
}

/** "Got it" hides one night's alert, at the level it had. */
export function dismissNight(date: string, level: Level, tonight: string): Dismissed {
  const kept = Object.fromEntries(Object.entries(loadDismissed()).filter(([d]) => d >= tonight));
  const next = { ...kept, [date]: level };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Without it the alert comes back; that is all.
  }
  return next;
}

/** A dismissed night returns only if it has dropped from Watch into Danger. */
export const isHidden = (alert: Pick<NightAlert, 'date' | 'level'>, dismissed: Dismissed) => {
  const was = dismissed[alert.date];
  return was !== undefined && !(was === 'watch' && alert.level === 'danger');
};
