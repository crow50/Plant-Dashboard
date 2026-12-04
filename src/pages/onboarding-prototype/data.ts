// PROTOTYPE (throwaway): stub data + in-memory state for the setup/onboarding question (issue #55).
// Uses the *new* domain model from CONTEXT.md (Garden, Areas, Plants from Plant Guides). Nothing is persisted
// and no network is called: the zone lookup and phone location are simulated.
import { useCallback, useState } from 'react';
import { inferZoneFromState } from '../../utils/zoneUtils';

// ---- location (settled by "Weather and zone lookup services": ZIP first, fallbacks below) ----
export type LookupMode = 'ok' | 'notfound' | 'offline';
export const LOOKUP_OPTIONS: LookupMode[] = ['ok', 'notfound', 'offline'];
export interface Loc { zip?: string; lat?: number; lon?: number; zone: string; source: 'zip' | 'device' | 'manual' }

export const ZONES = Array.from({ length: 13 }, (_, i) => [`${i + 1}a`, `${i + 1}b`]).flat();
export const STATES = ['Alabama', 'Arizona', 'California', 'Florida', 'Georgia', 'Louisiana', 'Maryland', 'New York', 'Ohio', 'Texas', 'Virginia', 'Washington'];
export const guessZone = inferZoneFromState;

const ZIP_ZONE: Record<string, string> = { '3': '9a', '7': '8b', '2': '7a', '9': '9b', '1': '7b', '0': '6b' };
/** Pretends to be phzmapi.org. A ZIP starting 0000 is "not found" in `ok` mode too, to show the fallback. */
export async function lookupZip(zip: string, mode: LookupMode) {
  await new Promise(r => setTimeout(r, 650));
  if (mode === 'offline') return 'offline' as const;
  if (mode === 'notfound' || zip.startsWith('00000')) return 'notfound' as const;
  return { zone: ZIP_ZONE[zip[0]] ?? '8a', lat: 29.65, lon: -82.32 };
}
export async function phoneLocation() {
  await new Promise(r => setTimeout(r, 700));
  return { lat: 29.65, lon: -82.32 };
}

// ---- Areas ----
export interface PArea { id: string; name: string; kind: string; sheltered: boolean; zone: number | null }
export const AREA_KINDS = [
  { kind: 'Bed', label: 'Raised bed', name: 'Raised bed 1', sheltered: false },
  { kind: 'Container', label: 'Pot or container', name: 'Patio pot', sheltered: false },
  { kind: 'Windowsill', label: 'Windowsill or shelf', name: 'Kitchen windowsill', sheltered: true },
  { kind: 'Greenhouse', label: 'Greenhouse', name: 'Greenhouse', sheltered: true },
  { kind: 'Guild', label: 'Guild', name: 'Guild under the pear', sheltered: false },
  { kind: 'Orchard', label: 'Orchard or food forest', name: 'Food forest', sheltered: false },
];

/** Variant C: starter Areas by scale. */
export const SCALES = [
  { id: 'pots', title: 'A few pots or a windowsill', blurb: 'Containers, indoors or on a patio', areas: [
    { name: 'Kitchen windowsill', kind: 'Windowsill', sheltered: true, zone: 0 },
    { name: 'Patio pots', kind: 'Container', sheltered: false, zone: 1 },
  ] },
  { id: 'beds', title: 'Raised beds and a yard', blurb: 'Vegetables, herbs, a few fruit trees', areas: [
    { name: 'Herb bed', kind: 'Bed', sheltered: false, zone: 1 },
    { name: 'Raised beds', kind: 'Bed', sheltered: false, zone: 1 },
    { name: 'Fruit trees', kind: 'Orchard', sheltered: false, zone: 3 },
  ] },
  { id: 'forest', title: 'Food forest or homestead', blurb: 'Zones from kitchen door to woodlot', areas: [
    { name: 'Herb spiral', kind: 'Bed', sheltered: false, zone: 1 },
    { name: 'Raised beds', kind: 'Bed', sheltered: false, zone: 1 },
    { name: 'Greenhouse', kind: 'Greenhouse', sheltered: true, zone: 2 },
    { name: 'Food forest', kind: 'Orchard', sheltered: false, zone: 3 },
    { name: 'Woodlot edge', kind: 'Orchard', sheltered: false, zone: 4 },
  ] },
];

// ---- Plant Guides (stand-ins for the bundled, read-only guides) ----
export interface Guide { id: string; name: string; layer: string; uses: string; every: number }
export const GUIDES: Guide[] = [
  { id: 'basil', name: 'Basil', layer: 'Herbaceous', uses: 'herb', every: 2 },
  { id: 'tomato', name: 'Tomato', layer: 'Herbaceous', uses: 'vegetable, fruit', every: 2 },
  { id: 'lettuce', name: 'Lettuce', layer: 'Herbaceous', uses: 'vegetable', every: 2 },
  { id: 'rosemary', name: 'Rosemary', layer: 'Shrub', uses: 'herb, tea', every: 7 },
  { id: 'mint', name: 'Mint', layer: 'Ground cover', uses: 'herb, tea', every: 3 },
  { id: 'blueberry', name: 'Blueberry', layer: 'Shrub', uses: 'fruit', every: 4 },
  { id: 'fig', name: 'Fig', layer: 'Understory', uses: 'fruit', every: 7 },
  { id: 'mulberry', name: 'Mulberry', layer: 'Canopy', uses: 'fruit', every: 10 },
  { id: 'comfrey', name: 'Comfrey', layer: 'Herbaceous', uses: 'medicinal, pollinator', every: 7 },
  { id: 'sweetpotato', name: 'Sweet potato', layer: 'Root', uses: 'vegetable', every: 5 },
  { id: 'pigeonpea', name: 'Pigeon pea', layer: 'Shrub', uses: 'nitrogen-fixer, vegetable', every: 7 },
  { id: 'lemon', name: 'Meyer lemon', layer: 'Understory', uses: 'fruit', every: 5 },
  { id: 'roselle', name: 'Roselle', layer: 'Shrub', uses: 'tea', every: 4 },
  { id: 'passionfruit', name: 'Passionfruit', layer: 'Vine', uses: 'fruit', every: 4 },
];

// ---- in-memory garden ----
export interface PPlant { id: string; guide: Guide; areaId: string; firstDue: 'today' | 'interval'; done: boolean }
let uid = 0;
const nid = () => `p${++uid}`;

export function useDemo() {
  const [name, setName] = useState('My Garden');
  const [loc, setLoc] = useState<Loc | null>(null);
  const [areas, setAreas] = useState<PArea[]>([]);
  const [plants, setPlants] = useState<PPlant[]>([]);
  const [drive, setDrive] = useState(false);
  const addArea = useCallback((a: Omit<PArea, 'id'>) => {
    const id = nid();
    setAreas(x => [...x, { ...a, id }]);
    return id;
  }, []);
  const addPlant = useCallback((guide: Guide, areaId: string, firstDue: 'today' | 'interval') => {
    setPlants(x => [...x, { id: nid(), guide, areaId, firstDue, done: false }]);
  }, []);
  const toggleDone = useCallback((id: string) => setPlants(x => x.map(p => (p.id === id ? { ...p, done: !p.done } : p))), []);
  return { name, setName, loc, setLoc, areas, addArea, setAreas, plants, addPlant, toggleDone, drive, setDrive };
}
export type Demo = ReturnType<typeof useDemo>;
