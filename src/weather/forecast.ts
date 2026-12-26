// The forecast, from Open-Meteo straight from the browser (issues #50, #79). Nothing here reads the Garden.
import * as v from 'valibot';

export interface Day {
  /** Local calendar date at the Garden, YYYY-MM-DD. */
  date: string;
  /** Inches of rain (modelled), the whole day. */
  rainIn: number;
  /** Chance of rain, percent, for days ahead. */
  rainChance?: number;
}

export interface Hour {
  /** Local date and hour at the Garden, YYYY-MM-DDTHH:00. */
  time: string;
  /** Degrees Fahrenheit. */
  tempF: number;
}

export interface Forecast {
  fetchedAt: string;
  lat: number;
  lon: number;
  days: Day[];
  hours: Hour[];
}

const answer = v.object({
  daily: v.object({
    time: v.array(v.string()),
    precipitation_sum: v.array(v.nullable(v.number())),
    precipitation_probability_max: v.optional(v.array(v.nullable(v.number()))),
  }),
  hourly: v.object({
    time: v.array(v.string()),
    temperature_2m: v.array(v.nullable(v.number())),
  }),
});

export const URL_BASE = 'https://api.open-meteo.com/v1/forecast';
export const TIMEOUT_MS = 10_000;

export function forecastUrl(lat: number, lon: number) {
  const query = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    daily: 'precipitation_sum,precipitation_probability_max',
    hourly: 'temperature_2m',
    past_days: '2',
    forecast_days: '7',
    temperature_unit: 'fahrenheit',
    precipitation_unit: 'inch',
    timezone: 'auto',
  });
  return `${URL_BASE}?${query}`;
}

/** What Open-Meteo answered, as days and hours. A day or an hour with no figure is left out rather than guessed. */
export function parseForecast(body: unknown): Pick<Forecast, 'days' | 'hours'> {
  const { daily, hourly } = v.parse(answer, body);
  const days = daily.time.flatMap((date, i): Day[] => {
    const rain = daily.precipitation_sum[i];
    if (rain === null || rain === undefined) return [];
    const chance = daily.precipitation_probability_max?.[i];
    return [{ date, rainIn: rain, ...(typeof chance === 'number' && { rainChance: chance }) }];
  });
  const hours = hourly.time.flatMap((time, i): Hour[] => {
    const tempF = hourly.temperature_2m[i];
    return typeof tempF === 'number' ? [{ time, tempF }] : [];
  });
  return { days, hours };
}

// Two parts of Today ask for the same forecast at once; one request answers both (issue #179).
const inFlight = new Map<string, Promise<Forecast>>();

export function fetchForecast(lat: number, lon: number, now: Date = new Date()): Promise<Forecast> {
  const key = `${lat},${lon}`;
  const running = inFlight.get(key);
  if (running) return running;
  const request = (async () => {
    const response = await fetch(forecastUrl(lat, lon), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
    return { fetchedAt: now.toISOString(), lat, lon, ...parseForecast(await response.json()) };
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

const HOUR = 60 * 60 * 1000;
export const REFRESH_AFTER_MS = HOUR;
export const AS_OF_AFTER_MS = 3 * HOUR;
export const HIDE_AFTER_MS = 24 * HOUR;

export const ageOf = (forecast: Forecast, now: Date) => now.getTime() - Date.parse(forecast.fetchedAt);
/** Older than an hour: look again. */
export const needsRefresh = (forecast: Forecast | null, now: Date) => !forecast || ageOf(forecast, now) > REFRESH_AFTER_MS;
/** Older than three hours: say when it is from. */
export const showsAsOf = (forecast: Forecast, now: Date) => ageOf(forecast, now) > AS_OF_AFTER_MS;
/** Older than a day: do not show it at all. */
export const isExpired = (forecast: Forecast, now: Date) => ageOf(forecast, now) > HIDE_AFTER_MS;

const KEY = 'plant-dashboard:forecast';

/** The cached forecast, only if it is for this place (to about 1 km) and still a valid shape. */
export function loadCached(lat: number, lon: number): Forecast | null {
  try {
    const cached = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Forecast | null;
    if (!cached || Math.abs(cached.lat - lat) > 0.01 || Math.abs(cached.lon - lon) > 0.01) return null;
    // A forecast cached before hours were fetched cannot judge a night, so it is fetched again.
    return Array.isArray(cached.days) && Array.isArray(cached.hours) && typeof cached.fetchedAt === 'string' ? cached : null;
  } catch {
    return null;
  }
}

export function saveCached(forecast: Forecast) {
  try {
    localStorage.setItem(KEY, JSON.stringify(forecast));
  } catch {
    // A full or blocked store only costs the cache.
  }
}
