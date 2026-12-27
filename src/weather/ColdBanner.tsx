import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { useRecords } from '../db/react';
import { useGuides } from '../plants/useGuides';
import { addDays } from '../scheduling/dates';
import { coldAlerts, dismissNight, isHidden, loadDismissed } from './cold';
import type { Forecast } from './forecast';


/** One collapsible banner above the Area: the cold nights ahead and the Plants at risk (issue #80). Advisory only. */
export default function ColdBanner({ forecast, now }: { forecast: Forecast; now: Date }) {
  const plants = useRecords('plant');
  const { guideOf } = useGuides();
  const limitOf = (plant: { guideId: string }) => guideOf(plant.guideId)?.minTempF;
  const areas = useRecords('area');
  const [dismissed, setDismissed] = useState(loadDismissed);
  const [open, setOpen] = useState(false);
  const { tonight, alerts, noLimit } = coldAlerts(forecast.hours, now, plants, areas, limitOf);
  const shown = alerts.filter(a => !isHidden(a, dismissed));
  if (shown.length === 0) return null;

  const nightName = (date: string) => (date === tonight ? 'tonight' : date === addDays(tonight, 1) ? 'tomorrow night' : format(parseISO(date), 'EEEE'));
  const [worst] = shown;
  const count = new Set(shown.flatMap(a => a.byArea.flatMap(g => g.plants.map(p => p.plant.id)))).size;

  return (
    <section
      aria-label="Cold alert"
      className={`card-sm space-y-2 p-3 text-sm ${worst.level === 'danger' ? 'border-red-400 text-red-100' : 'text-amber-100'}`}
    >
      <button type="button" className="flex w-full items-center justify-between gap-2 text-left font-semibold" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span>
          {worst.level === 'danger' ? 'Cold danger' : 'Cold watch'} {nightName(worst.date)}: low {Math.round(worst.lowF)}°F. {count} Plant{count === 1 ? '' : 's'} at risk.
        </span>
        <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="space-y-3">
          {shown.map(alert => (
            <div key={alert.date} className="space-y-1">
              <p className="font-medium">
                {alert.level === 'danger' ? 'Danger' : 'Watch'}: {nightName(alert.date)}, low {Math.round(alert.lowF)}°F
              </p>
              {alert.byArea.map(({ area, plants: group }) => (
                <div key={area.id}>
                  <p className="text-garden-100">
                    {area.name}
                  </p>
                  <ul className="list-disc pl-5">
                    {group.map(({ plant, limitF }) => (
                      <li key={plant.id}>
                        {plant.name}
                        {plant.container && ' (in a container: it can be moved inside)'} is damaged below about {limitF}°F
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <button type="button" className="btn-secondary" onClick={() => setDismissed(dismissNight(alert.date, alert.level, tonight))}>
                Got it
              </button>
            </div>
          ))}
          {noLimit > 0 && (
            <p className="text-garden-200">
              {noLimit} Plant{noLimit === 1 ? ' has' : 's have'} no cold limit set.
            </p>
          )}
          <p className="text-garden-300">Check your own thermometer.</p>
        </div>
      )}
    </section>
  );
}
