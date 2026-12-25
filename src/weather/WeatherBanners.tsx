import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { useGardenStore, useRecords } from '../db/react';
import { useGuides } from '../plants/useGuides';
import { addDays } from '../scheduling/dates';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import ColdBanner from './ColdBanner';
import { showsAsOf } from './forecast';
import { likelyTomorrow, loadHandled, markHandled, rainOffers, unmarkHandled } from './rain';
import { useForecast } from './useForecast';


/**
 * Weather on Today (issue #79). `alerts` is what asks something of the owner, above the walk: the cold
 * banner and the rain offer. `notes` is the quiet line about tomorrow and the credit, below it so the walk
 * is what a small screen opens on (issue #179).
 */
export default function WeatherBanners({
  today,
  part,
  onCounted,
}: {
  today: string;
  part: 'alerts' | 'notes';
  /** `restore` offers the day again, for an Undo. */
  onCounted: (counted: { date: string; entryIds: string[]; restore: () => void }) => void;
}) {
  const store = useGardenStore();
  const { guideOf } = useGuides();
  const guideTasksOf = (guideId: string) => guideOf(guideId)?.tasks ?? {};
  const [garden] = useRecords('garden');
  const { forecast, now } = useForecast(garden);
  const [handled, setHandled] = useState(loadHandled);
  const { save, saving, failure } = useSave();
  if (!forecast) return null;

  const offers = rainOffers(forecast.days, today, handled);
  const likely = likelyTomorrow(forecast.days, today);
  const dayName = (date: string) => (date === today ? 'today' : date === addDays(today, -1) ? 'yesterday' : format(parseISO(date), 'EEEE'));

  if (part === 'notes') {
    return (
      <div className="space-y-2" data-slot="weather">
        {likely !== undefined && <p className="text-sm text-garden-200">Rain likely tomorrow ({likely}%).</p>}
        <p className="text-xs text-garden-300">
          {showsAsOf(forecast, now) && `Weather as of ${format(parseISO(forecast.fetchedAt), 'p')}. `}
          <a href="https://open-meteo.com/" className="underline" target="_blank" rel="noopener noreferrer">
            Weather by Open-Meteo.com
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2" data-slot="weather">
      <ColdBanner forecast={forecast} today={today} />
      {offers.map(day => (
        <section key={day.date} className="card-sm space-y-2 p-3 text-sm text-garden-100" aria-label={`Rain ${dayName(day.date)}`}>
          <p>
            About {day.rainIn.toFixed(2).replace(/0$/, '')} in of rain fell {dayName(day.date)}. That figure is modelled, not measured.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-primary"
              disabled={saving}
              onClick={() =>
                void save(async () => {
                  const entryIds = await store.countRain(day.date, guideTasksOf);
                  setHandled(markHandled(day.date, today));
                  onCounted({ date: day.date, entryIds, restore: () => setHandled(unmarkHandled(day.date)) });
                })
              }
            >
              Count rain as watering
            </button>
            <button type="button" className="btn-secondary" onClick={() => setHandled(markHandled(day.date, today))}>
              Not now
            </button>
          </div>
        </section>
      ))}
      <Failure message={failure} />
    </div>
  );
}
