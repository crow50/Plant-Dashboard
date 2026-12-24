import { useEffect, useState } from 'react';
import { fetchForecast, isExpired, loadCached, needsRefresh, saveCached, type Forecast } from './forecast';

/**
 * The Garden's forecast: the cache first, refreshed when older than an hour, when the app returns to
 * the foreground, and quietly on failure (issue #79). Null with no location, nothing cached, or a
 * forecast more than a day old.
 */
export function useForecast(place: { lat?: number; lon?: number } | undefined) {
  const { lat, lon } = place ?? {};
  const [forecast, setForecast] = useState<Forecast | null>(() =>
    lat === undefined || lon === undefined ? null : loadCached(lat, lon),
  );
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    let live = true;
    const look = () => {
      const current = new Date();
      setNow(current);
      const cached = loadCached(lat, lon);
      setForecast(cached);
      if (!needsRefresh(cached, current)) return;
      fetchForecast(lat, lon, current)
        .then(fresh => {
          saveCached(fresh);
          if (live) {
            setForecast(fresh);
            setNow(new Date());
          }
        })
        .catch(() => {
          // Quiet: the cached forecast, if any, stays, and the offline app carries on.
        });
    };
    const onVisible = () => document.visibilityState === 'visible' && look();
    look();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [lat, lon]);

  return { forecast: forecast && !isExpired(forecast, now) ? forecast : null, now };
}
