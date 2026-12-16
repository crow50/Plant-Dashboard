// Pure command planners: records in, changes out. No IndexedDB and no clock.
import {
  AREA_KINDS,
  type Area,
  type AreaKind,
  type Change,
  type Garden,
  type Records,
  type SoilOverrides,
  type StoreName,
  type StoredRecord,
} from './records';
import { parentChoices } from './nesting';

export interface PlanContext {
  /** The current instant, ISO 8601. */
  now: string;
  newId: () => string;
}

export interface NewGarden {
  name: string;
  hardinessZone: string;
}

export function planCreateGarden(gardens: Garden[], input: NewGarden, ctx: PlanContext): Change[] {
  if (gardens.length > 0) throw new Error('This device already has a Garden');
  const garden: Garden = {
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    name: input.name,
    hardinessZone: input.hardinessZone,
  };
  return [{ store: 'garden', put: garden }];
}

export function planUpdateGarden(gardens: Garden[], input: NewGarden, ctx: PlanContext): Change[] {
  const [garden] = gardens;
  if (!garden) throw new Error('There is no Garden to edit');
  const { name, hardinessZone } = input;
  return [{ store: 'garden', put: { ...garden, name, hardinessZone, updatedAt: ctx.now } }];
}

export interface NewArea {
  name: string;
  kind: AreaKind;
  permacultureZone?: number;
  sheltered: boolean;
  heated: boolean;
  parentAreaId?: string;
  containerSize?: string;
  containerMaterial?: string;
  soil?: SoilOverrides;
}

/** The fields of an Area the owner sets, checked and cleaned. */
function areaFields(input: NewArea) {
  const name = input.name.trim();
  if (!name) throw new Error('An Area needs a name');
  if (!AREA_KINDS.includes(input.kind)) throw new Error('That is not a kind of Area');
  const { permacultureZone: zone } = input;
  if (zone !== undefined && !(Number.isInteger(zone) && zone >= 0 && zone <= 5)) {
    throw new Error('Permaculture Zone is a whole number from 0 to 5');
  }
  const container = input.kind === 'container';
  return {
    name,
    kind: input.kind,
    ...(zone !== undefined && { permacultureZone: zone }),
    sheltered: input.sheltered,
    heated: input.heated,
    ...(input.parentAreaId && { parentAreaId: input.parentAreaId }),
    ...(container && input.containerSize && { containerSize: input.containerSize }),
    ...(container && input.containerMaterial && { containerMaterial: input.containerMaterial }),
    ...(input.soil && { soil: input.soil }),
  };
}

function checkNesting(live: Area[], id: string | undefined, parentAreaId: string | undefined) {
  if (!parentAreaId) return;
  if (parentAreaId === id) throw new Error('An Area cannot be inside itself');
  if (!live.some(area => area.id === parentAreaId)) {
    throw new Error('That parent Area does not exist');
  }
  if (!parentChoices(live, id).some(area => area.id === parentAreaId)) {
    throw new Error('Areas nest only one level deep');
  }
}

const alive = (areas: Area[]) => areas.filter(area => !area.deletedAt);

export function planCreateArea(areas: Area[], input: NewArea, ctx: PlanContext): Change[] {
  checkNesting(alive(areas), undefined, input.parentAreaId);
  const area: Area = {
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    ...areaFields(input),
    dismissedPairs: [],
  };
  return [{ store: 'area', put: area }];
}

export function planUpdateArea(
  areas: Area[],
  id: string,
  input: NewArea,
  ctx: PlanContext,
): Change[] {
  const live = alive(areas);
  const existing = live.find(area => area.id === id);
  if (!existing) throw new Error('That Area does not exist');
  checkNesting(live, id, input.parentAreaId);
  const { createdAt, dismissedPairs } = existing;
  return [
    {
      store: 'area',
      put: { id, createdAt, updatedAt: ctx.now, ...areaFields(input), dismissedPairs },
    },
  ];
}

const TOMBSTONE_DAYS = 90;

/**
 * Which tombstones can be dropped for good. One that a sync has not carried yet is kept, unless
 * Drive was never connected (`lastSyncAt` is null) and there is nobody to tell.
 */
export function planPurge(
  records: { [S in StoreName]?: Records[S][] },
  { now, lastSyncAt }: { now: string; lastSyncAt: string | null },
): Change[] {
  const cutoff = new Date(Date.parse(now) - TOMBSTONE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const expired = ({ deletedAt }: StoredRecord) =>
    deletedAt !== undefined &&
    deletedAt < cutoff &&
    (lastSyncAt === null || deletedAt < lastSyncAt);

  return (Object.entries(records) as [StoreName, StoredRecord[]][]).flatMap(([store, list]) =>
    list.filter(expired).map(record => ({ store, delete: record.id })),
  );
}

/** Deletes every record of every store, tombstones included. */
export function planErase(records: { [S in StoreName]?: Records[S][] }): Change[] {
  return (Object.entries(records) as [StoreName, StoredRecord[]][]).flatMap(([store, list]) =>
    list.map(record => ({ store, delete: record.id })),
  );
}
