// PROTOTYPE (throwaway): stub data + in-memory state for the Today view question (issue #42).
// Uses the *new* domain model from CONTEXT.md (Areas with Permaculture Zones, stored Tasks),
// not the old localStorage model. Nothing here is persisted.
import { useCallback, useMemo, useRef, useState } from 'react';

export type Kind = 'water' | 'feed' | 'harvest' | 'inspect';
export type Status = 'due' | 'done' | 'skipped' | 'snoozed';

export interface PArea { id: string; name: string; kind: string; zone: number | null; indoor: boolean }
export interface PPlant { id: string; name: string; areaId: string; tender?: boolean }
export interface PTask { id: string; plantId: string; kind: Kind; overdue: number; note?: string; status: Status; snoozeDays?: number }
export interface Row extends PTask { plant: PPlant; area: PArea }
export interface AreaGroup { area: PArea; rows: Row[] }

export const KINDS: Kind[] = ['water', 'feed', 'harvest', 'inspect'];
export const KIND_META: Record<Kind, { label: string; every: number }> = {
  water: { label: 'Water', every: 3 },
  feed: { label: 'Feed', every: 14 },
  harvest: { label: 'Harvest', every: 2 },
  inspect: { label: 'Inspect', every: 7 },
};

const areas: PArea[] = [
  { id: 'a1', name: 'Kitchen windowsill', kind: 'Container', zone: 0, indoor: true },
  { id: 'a2', name: 'Herb spiral', kind: 'Bed', zone: 1, indoor: false },
  { id: 'a3', name: 'Raised bed 3', kind: 'Bed', zone: 1, indoor: false },
  { id: 'a6', name: 'Greenhouse', kind: 'Greenhouse', zone: null, indoor: true },
  { id: 'a4', name: 'Guild under the pear', kind: 'Guild', zone: 2, indoor: false },
  { id: 'a5', name: 'Berry row', kind: 'Bed', zone: 2, indoor: false },
  { id: 'a7', name: 'Orchard', kind: 'Orchard', zone: 3, indoor: false },
];

const plants: PPlant[] = [
  { id: 'p1', name: 'Basil', areaId: 'a1', tender: true },
  { id: 'p2', name: 'Mint (pot)', areaId: 'a1' },
  { id: 'p3', name: 'Chives (pot)', areaId: 'a1' },
  { id: 'p4', name: 'Oregano', areaId: 'a2' },
  { id: 'p5', name: 'Parsley', areaId: 'a2' },
  { id: 'p6', name: 'Thyme', areaId: 'a2' },
  { id: 'p7', name: 'Sage', areaId: 'a2' },
  { id: 'p8', name: 'Lettuce patch', areaId: 'a3' },
  { id: 'p9', name: 'Tomato ‘Cherokee Purple’', areaId: 'a3', tender: true },
  { id: 'p10', name: 'Tomato ‘Sungold’', areaId: 'a3', tender: true },
  { id: 'p11', name: 'Pepper ‘Jalapeño’', areaId: 'a3', tender: true },
  { id: 'p12', name: 'Marigolds', areaId: 'a3' },
  { id: 'p13', name: 'Pear tree', areaId: 'a4' },
  { id: 'p14', name: 'Comfrey', areaId: 'a4' },
  { id: 'p15', name: 'Nasturtium', areaId: 'a4' },
  { id: 'p16', name: 'Blueberry ‘Sunshine Blue’', areaId: 'a5' },
  { id: 'p17', name: 'Raspberry', areaId: 'a5' },
  { id: 'p18', name: 'Strawberry patch', areaId: 'a5' },
  { id: 'p19', name: 'Cucumber', areaId: 'a6', tender: true },
  { id: 'p20', name: 'Seedling tray', areaId: 'a6', tender: true },
  { id: 'p21', name: 'Fig', areaId: 'a7' },
  { id: 'p22', name: 'Meyer lemon', areaId: 'a7', tender: true },
];

const FEED = 'Suggestion: fish emulsion. Check your product label.';
const t = (plantId: string, kind: Kind, overdue = 0, note?: string): Omit<PTask, 'id' | 'status'> => ({ plantId, kind, overdue, note });
const seed: PTask[] = [
  t('p1', 'water', 1), t('p1', 'feed', 0, FEED), t('p2', 'water'), t('p3', 'water'),
  t('p4', 'water'), t('p5', 'water'), t('p5', 'harvest', 0, 'Leaves, outer stems first'), t('p6', 'inspect'), t('p7', 'harvest'),
  t('p8', 'water'), t('p8', 'harvest', 0, 'Cut-and-come-again'),
  t('p9', 'water'), t('p9', 'feed', 2, FEED), t('p10', 'water'), t('p10', 'feed', 2, FEED),
  t('p11', 'water'), t('p12', 'water'),
  t('p13', 'inspect', 0, 'Check for fire blight'), t('p14', 'harvest', 0, 'Chop and drop'), t('p15', 'water'),
  t('p16', 'water', 1), t('p16', 'feed', 3, 'Suggestion: acid-loving mix. Check your product label.'), t('p17', 'water'),
  t('p18', 'water'), t('p18', 'harvest'),
  t('p19', 'water'), t('p19', 'feed', 0, FEED), t('p20', 'water'),
  t('p21', 'water', 2), t('p22', 'water'), t('p22', 'feed', 1, 'Suggestion: citrus feed. Check your product label.'),
].map((x, i) => ({ ...x, id: `t${i}`, status: 'due' as Status }));

const byId = <T extends { id: string }>(xs: T[]) => Object.fromEntries(xs.map(x => [x.id, x])) as Record<string, T>;
const areaById = byId(areas);
const plantById = byId(plants);

const zoneRank = (a: PArea) => (a.zone === null ? 99 : a.zone);

export function zoneLabel(a: PArea) {
  return a.zone === null ? 'No zone' : `Zone ${a.zone}`;
}

export function snoozeLabel(d: number) {
  return d === 7 ? '1 wk' : `${d}d`;
}

export function useToday() {
  const [tasks, setTasks] = useState<PTask[]>(seed);
  const [toast, setToast] = useState<{ text: string; prev: PTask[] } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

  const rows: Row[] = useMemo(
    () => tasks.map(tk => ({ ...tk, plant: plantById[tk.plantId], area: areaById[plantById[tk.plantId].areaId] })),
    [tasks],
  );

  // Areas that have at least one task today, nearest Permaculture Zone first (no zone last).
  const groups: AreaGroup[] = useMemo(() => {
    const m = new Map<string, AreaGroup>();
    for (const r of rows) {
      if (!m.has(r.area.id)) m.set(r.area.id, { area: r.area, rows: [] });
      m.get(r.area.id)!.rows.push(r);
    }
    return [...m.values()].sort((a, b) => zoneRank(a.area) - zoneRank(b.area) || a.area.name.localeCompare(b.area.name));
  }, [rows]);

  const apply = useCallback((ids: string[], status: Status, snoozeDays?: number, rainNote = false) => {
    if (ids.length === 0) return;
    const prev = tasksRef.current;
    const set = new Set(ids);
    setTasks(prev.map(tk => (set.has(tk.id) ? { ...tk, status, snoozeDays } : tk)));
    const n = ids.length;
    const noun = n === 1 ? 'task' : 'tasks';
    const text =
      status === 'done'
        ? rainNote
          ? `Rain counted as watering for ${n} ${noun} · Log Entries created`
          : `Done ${n} ${noun} · ${n === 1 ? 'Log Entry' : 'Log Entries'} created, next Tasks scheduled`
        : status === 'skipped'
          ? `Skipped ${n} ${noun} · no Log Entry`
          : `Snoozed ${n} ${noun} · back in ${snoozeLabel(snoozeDays ?? 1)}`;
    window.clearTimeout(timer.current);
    setToast({ text, prev });
    timer.current = window.setTimeout(() => setToast(null), 6000);
  }, []);

  const undo = useCallback(() => {
    setToast(t0 => {
      if (t0) setTasks(t0.prev);
      return null;
    });
  }, []);

  const dueCount = rows.filter(r => r.status === 'due').length;
  return { rows, groups, apply, undo, toast, total: rows.length, dueCount, doneCount: rows.length - dueCount };
}

export type Today = ReturnType<typeof useToday>;
export type Wx = 'both' | 'rain' | 'frost' | 'none';
export const WX_OPTIONS: Wx[] = ['both', 'rain', 'frost', 'none'];
export const allPlants = plants;
