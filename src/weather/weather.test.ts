import { afterEach, describe, expect, it } from 'vitest';
import {
  forecastUrl,
  isExpired,
  loadCached,
  needsRefresh,
  parseForecast,
  saveCached,
  showsAsOf,
  type Forecast,
} from './forecast';
import { likelyTomorrow, loadHandled, markHandled, rainOffers } from './rain';

afterEach(() => localStorage.clear());

const day = (date: string, rainIn: number, rainChance?: number) => ({ date, rainIn, ...(rainChance !== undefined && { rainChance }) });

describe('parseForecast', () => {
  it('reads the daily arrays, and leaves out a day with no figure', () => {
    const { days, hours } = parseForecast({
      hourly: { time: ['2026-03-09T05:00', '2026-03-09T06:00'], temperature_2m: [33.9, null] },
      daily: {
        time: ['2026-03-09', '2026-03-10', '2026-03-11'],
        precipitation_sum: [0.4, null, 0],
        precipitation_probability_max: [90, 10, 70],
      },
    });
    expect(days).toEqual([
      { date: '2026-03-09', rainIn: 0.4, rainChance: 90 },
      { date: '2026-03-11', rainIn: 0, rainChance: 70 },
    ]);
    expect(hours).toEqual([{ time: '2026-03-09T05:00', tempF: 33.9 }]);
  });

  it('refuses an answer of the wrong shape', () => {
    expect(() => parseForecast({ daily: { time: 'x' } })).toThrow();
    expect(() => parseForecast(null)).toThrow();
  });
});

describe('forecastUrl', () => {
  it('asks for US units, two past days and a week ahead', () => {
    const url = new URL(forecastUrl(29.65, -82.32));
    expect(url.origin).toBe('https://api.open-meteo.com');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      latitude: '29.65', longitude: '-82.32', past_days: '2', forecast_days: '7',
      hourly: 'temperature_2m', temperature_unit: 'fahrenheit', precipitation_unit: 'inch',
    });
  });
});

describe('freshness', () => {
  const at = (iso: string): Forecast => ({ fetchedAt: iso, lat: 1, lon: 2, days: [], hours: [] });
  const now = new Date('2026-03-10T12:00:00Z');
  it('refreshes after an hour, says "as of" after three, hides after a day', () => {
    expect(needsRefresh(null, now)).toBe(true);
    expect(needsRefresh(at('2026-03-10T11:30:00Z'), now)).toBe(false);
    expect(needsRefresh(at('2026-03-10T10:30:00Z'), now)).toBe(true);
    expect(showsAsOf(at('2026-03-10T10:30:00Z'), now)).toBe(false);
    expect(showsAsOf(at('2026-03-10T08:30:00Z'), now)).toBe(true);
    expect(isExpired(at('2026-03-10T08:30:00Z'), now)).toBe(false);
    expect(isExpired(at('2026-03-09T11:00:00Z'), now)).toBe(true);
  });
});

describe('the cache', () => {
  it('is kept per place', () => {
    const forecast: Forecast = { fetchedAt: '2026-03-10T11:00:00Z', lat: 29.65, lon: -82.32, days: [], hours: [] };
    saveCached(forecast);
    expect(loadCached(29.65, -82.32)).toEqual(forecast);
    expect(loadCached(29.655, -82.325)).toEqual(forecast);
    expect(loadCached(40, -75)).toBeNull();
  });
  it('fetches again when the cached forecast has no hours', () => {
    localStorage.setItem('plant-dashboard:forecast', JSON.stringify({ fetchedAt: '2026-03-10T11:00:00Z', lat: 1, lon: 2, days: [] }));
    expect(loadCached(1, 2)).toBeNull();
  });
  it('ignores junk', () => {
    localStorage.setItem('plant-dashboard:forecast', '{"nope":1}');
    expect(loadCached(1, 2)).toBeNull();
    localStorage.setItem('plant-dashboard:forecast', 'not json');
    expect(loadCached(1, 2)).toBeNull();
  });
});

describe('rainOffers', () => {
  const days = [day('2026-03-08', 1), day('2026-03-09', 0.25), day('2026-03-10', 0.24), day('2026-03-11', 2)];
  it('offers yesterday and today at 0.25 in or more, never other days', () => {
    expect(rainOffers(days, '2026-03-10', []).map(d => d.date)).toEqual(['2026-03-09']);
    expect(rainOffers([...days.slice(0, 2), day('2026-03-10', 0.5)], '2026-03-10', []).map(d => d.date)).toEqual(['2026-03-09', '2026-03-10']);
  });
  it('does not offer a day again once counted or dismissed', () => {
    expect(rainOffers(days, '2026-03-10', ['2026-03-09'])).toEqual([]);
  });
});

describe('likelyTomorrow', () => {
  it('shows a chance of 50 percent or more for tomorrow only', () => {
    expect(likelyTomorrow([day('2026-03-11', 0, 70)], '2026-03-10')).toBe(70);
    expect(likelyTomorrow([day('2026-03-11', 0, 40)], '2026-03-10')).toBeUndefined();
    expect(likelyTomorrow([day('2026-03-12', 0, 90)], '2026-03-10')).toBeUndefined();
  });
});

describe('handled days', () => {
  it('are remembered, and old ones forgotten', () => {
    markHandled('2026-02-01', '2026-02-01');
    markHandled('2026-03-09', '2026-03-10');
    expect(loadHandled()).toEqual(['2026-03-09']);
  });
});
