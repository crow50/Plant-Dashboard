// Cold alerts (issue #80, rules from #59): pure, so they are tested without a clock or a network.
import { addDays } from '../scheduling/dates';
import { shelteredFor } from '../areas/areas';
import type { Area, Plant } from '../db/records';
import type { Day } from './forecast';

/** Watch when the low is within this many degrees above a Plant's limit. */
export const WATCH_MARGIN_F = 4;
/** Tonight, tomorrow night, the night after. */
export const NIGHTS = 3;

export type Level = 'watch' | 'danger';

export interface AtRisk {
  plant: Plant;
  area: Area;
  /** The guide's lowest safe temperature. */
  limitF: number;
}

export interface NightAlert {
  /** The day whose low it is. */
  date: string;
  lowF: number;
  level: Level;
  /** Grouped by Area, in the order the Areas first appear. */
  byArea: { area: Area; plants: AtRisk[] }[];
}

export interface ColdResult {
  /** Danger nights first, then by date. */
  alerts: NightAlert[];
  /** Plants that could be hurt by cold but whose guide gives no limit. */
  noLimit: number;
}

/** What a Plant needs to be judged: nothing is guessed for a Plant with no guide or no limit. */
export type LimitOf = (plant: Plant) => number | undefined;

const levelFor = (lowF: number, limitF: number): Level | undefined =>
  lowF <= limitF ? 'danger' : lowF <= limitF + WATCH_MARGIN_F ? 'watch' : undefined;

/**
 * The next three nights against each Plant's limit. Left out: removed and Dormant Plants, and Plants in a
 * Sheltered Area, or in a sheltered container. A Plant with no limit is counted, never alerted.
 */
export function coldAlerts(days: readonly Day[], today: string, plants: readonly Plant[], areas: readonly Area[], limitOf: LimitOf): ColdResult {
  const exposed = plants.flatMap(plant => {
    const area = areas.find(a => a.id === plant.areaId && !a.deletedAt);
    return !plant.removedOn && !plant.deletedAt && plant.stage !== 'dormant' && area && !shelteredFor(plant, area) ? [{ plant, area }] : [];
  });
  const withLimit = exposed.flatMap(e => {
    const limitF = limitOf(e.plant);
    return limitF === undefined ? [] : [{ ...e, limitF }];
  });

  const alerts: NightAlert[] = [];
  for (let n = 0; n < NIGHTS; n++) {
    const date = addDays(today, n);
    const low = days.find(d => d.date === date)?.lowF;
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
  return { alerts, noLimit: exposed.length - withLimit.length };
}

const KEY = 'plant-dashboard:cold-dismissed';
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
export function dismissNight(date: string, level: Level, today: string): Dismissed {
  const kept = Object.fromEntries(Object.entries(loadDismissed()).filter(([d]) => d >= today));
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
