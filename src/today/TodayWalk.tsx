import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { effectiveZone } from '../areas/areas';
import UndoToast, { type Toast } from '../components/UndoToast';
import { useGardenStore, useRecords } from '../db/react';
import type { TaskKind } from '../db/records';
import { CARE_LABELS, guideById, KIND_LABELS } from '../plants/guides';
import { toLocalDate } from '../scheduling/dates';
import { snoozeOptions } from '../scheduling/plan';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import WeatherBanners from '../weather/WeatherBanners';
import { dueByArea, type DueRow } from './walk';

/** The device's date, refreshed when the app comes back to the foreground. */
function useToday() {
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  useEffect(() => {
    const refresh = () => setToday(toLocalDate(new Date()));
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);
  return today;
}

const guideTasksOf = (guideId: string) => guideById(guideId)?.tasks ?? {};
const SNOOZE_LABELS = ['Tomorrow', 'In 3 days', 'In a week'];

/** "Walk the garden" (issue #75): one Area at a time, nearest the house first. */
export default function TodayWalk() {
  const today = useToday();
  // A new day starts a new walk.
  return <Walk key={today} today={today} />;
}

function Walk({ today }: { today: string }) {
  const store = useGardenStore();
  const areas = useRecords('area');
  const plants = useRecords('plant');
  const tasks = useRecords('task');
  const due = dueByArea(areas, plants, tasks, today);
  const remaining = due.reduce((sum, d) => sum + d.count, 0);

  // The walk keeps its Areas and its total while Tasks clear, so Areas do not vanish under a thumb.
  const [order, setOrder] = useState<string[]>(() => due.map(d => d.area.id));
  const [total, setTotal] = useState(remaining);
  const missing = due.filter(d => !order.includes(d.area.id)).map(d => d.area.id);
  if (missing.length) setOrder([...order, ...missing]);
  if (remaining > total) setTotal(remaining);

  const [index, setIndex] = useState(0);
  const [toast, setToast] = useState<Toast>();
  const [snoozing, setSnoozing] = useState<TaskKind>();
  const { save, saving, failure } = useSave();
  const [touch, setTouch] = useState<{ x: number; y: number }>();

  const last = Math.max(order.length - 1, 0);
  const at = Math.min(index, last);
  const areaId = order[at];
  const here = due.find(d => d.area.id === areaId);
  const area = areas.find(a => a.id === areaId);
  const go = (to: number) => {
    setSnoozing(undefined);
    setIndex(Math.max(0, Math.min(to, last)));
  };

  const done = (rows: DueRow[], kind: TaskKind) =>
    save(async () => {
      const ids =
        rows.length === 1
          ? [await store.logCare(rows[0].plant.id, { kind, date: today }, guideTasksOf(rows[0].plant.guideId))]
          : await store.logCareForPlants(rows.map(r => r.plant.id), { kind, date: today }, guideTasksOf);
      const what = rows.length === 1 ? rows[0].plant.name : `${rows.length} Plants`;
      setToast({ message: `${CARE_LABELS[kind]}: ${what}.`, onUndo: () => store.undoLog(ids) });
    });

  const skip = (rows: DueRow[], kind: TaskKind) =>
    save(async () => {
      const ids = rows.map(r => r.task.id);
      await store.skipTasks(ids, guideTasksOf);
      setToast({ message: `Skipped ${KIND_LABELS[kind].toLowerCase()} for ${rows.length} Plant${rows.length === 1 ? '' : 's'}.`, onUndo: () => store.undoSkip(ids) });
    });

  const snooze = (rows: DueRow[], kind: TaskKind, until: string) =>
    save(async () => {
      setSnoozing(undefined);
      const previous = Object.fromEntries(rows.map(r => [r.task.id, r.task.snoozedUntil]));
      await store.snoozeTasks(rows.map(r => r.task.id), until);
      setToast({
        message: `Snoozed ${KIND_LABELS[kind].toLowerCase()} until ${until}.`,
        onUndo: () => store.undoSnooze(previous),
      });
    });

  if (plants.every(p => p.removedOn || p.deletedAt)) {
    return (
      <div className="space-y-2">
        <p className="text-garden-200">Add Plants to your Areas and their Tasks appear here.</p>
        <Link to="/garden" className="btn-secondary inline-block">
          Go to Garden
        </Link>
      </div>
    );
  }

  return (
    <div
      className="space-y-4"
      onTouchStart={e => setTouch({ x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={e => {
        if (!touch) return;
        const dx = e.changedTouches[0].clientX - touch.x;
        const dy = e.changedTouches[0].clientY - touch.y;
        setTouch(undefined);
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
      }}
    >
      <p className="text-sm text-garden-200" aria-live="polite">
        {total === 0 ? 'Nothing due today.' : `${total - remaining} of ${total} handled`}
      </p>
      <WeatherBanners
        today={today}
        onCounted={({ entryIds, restore }) =>
          setToast({
            message: entryIds.length
              ? `Counted rain as watering for ${entryIds.length} Plant${entryIds.length === 1 ? '' : 's'}.`
              : 'No Plants needed watering from rain.',
            onUndo: async () => {
              await store.undoLog(entryIds);
              restore();
            },
          })
        }
      />

      {total > 0 && remaining === 0 && (
        <p className="card-sm p-3 text-white">All done for today. Nice walk.</p>
      )}

      {order.length > 1 && (
        <nav aria-label="Areas to walk" className="flex items-center justify-center gap-2">
          {order.map((id, i) => {
            const name = areas.find(a => a.id === id)?.name ?? 'Area';
            const open = due.some(d => d.area.id === id);
            return (
              <button
                key={id}
                type="button"
                aria-label={name}
                aria-current={i === at ? 'step' : undefined}
                onClick={() => go(i)}
                className={`h-3 w-3 rounded-full border border-garden-400 ${i === at ? 'bg-white' : open ? 'bg-garden-500' : 'bg-garden-800'}`}
              />
            );
          })}
        </nav>
      )}

      {area && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="btn-secondary" disabled={at === 0} onClick={() => go(at - 1)} aria-label="Previous Area">
              ←
            </button>
            <div className="text-center">
              <h2 className="text-xl font-semibold text-white">{area.name}</h2>
              <p className="text-xs text-garden-300">
                {effectiveZone(area, areas) !== undefined ? `Permaculture Zone ${effectiveZone(area, areas)} · ` : ''}
                Area {at + 1} of {order.length}
              </p>
            </div>
            <button type="button" className="btn-secondary" disabled={at === last} onClick={() => go(at + 1)} aria-label="Next Area">
              →
            </button>
          </div>

          {!here && <p className="card-sm p-3 text-garden-200">Nothing left to do in {area.name}.</p>}

          {here?.groups.map(({ kind, rows }) => (
            <div key={kind} className="card space-y-2 p-3">
              <h3 className="font-semibold text-white">
                {KIND_LABELS[kind]} <span className="text-garden-300">({rows.length})</span>
              </h3>
              <ul className="space-y-1">
                {rows.map(row => (
                  <li key={row.task.id}>
                    <button
                      type="button"
                      className="card-sm flex min-h-12 w-full items-center justify-between gap-3 p-3 text-left text-white"
                      disabled={saving}
                      aria-label={`${row.plant.name}: mark ${KIND_LABELS[kind].toLowerCase()} done`}
                      onClick={() => void done([row], kind)}
                    >
                      <span>{row.plant.name}</span>
                      <span className="text-sm text-garden-300">
                        {row.overdue > 0 ? `${row.overdue} day${row.overdue === 1 ? '' : 's'} overdue` : 'Due today'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" disabled={saving} onClick={() => void done(rows, kind)}>
                  Done {rows.length === 1 ? 'it' : `rest (${rows.length})`}
                </button>
                <button type="button" className="btn-secondary" disabled={saving} onClick={() => void skip(rows, kind)}>
                  Skip {rows.length === 1 ? 'it' : 'rest'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  aria-expanded={snoozing === kind}
                  onClick={() => setSnoozing(s => (s === kind ? undefined : kind))}
                >
                  Snooze…
                </button>
              </div>
              {snoozing === kind && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Snooze until">
                  {snoozeOptions(today).map((until, i) => (
                    <button key={until} type="button" className="btn-secondary" disabled={saving} onClick={() => void snooze(rows, kind, until)}>
                      {SNOOZE_LABELS[i]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {at < last && (
            <button type="button" className="btn-primary w-full" onClick={() => go(at + 1)}>
              Next Area: {areas.find(a => a.id === order[at + 1])?.name}
            </button>
          )}
        </section>
      )}
      <Failure message={failure} />
      <UndoToast toast={toast} onClose={() => setToast(undefined)} />
    </div>
  );
}
