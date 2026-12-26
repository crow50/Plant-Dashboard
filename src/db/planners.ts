// Pure command planners: records in, changes out. No IndexedDB and no clock.
import {
  AREA_KINDS,
  type Area,
  type AreaKind,
  type Change,
  type Garden,
  type Plant,
  type Records,
  type SoilOverrides,
  type SoilTest,
  type StoreName,
  type StoredRecord,
  type Supply,
  SUPPLY_CATEGORIES,
  type SupplyCategory,
} from './records';
import { parentChoices } from './nesting';
import { CATEGORIES, inNewUnit, restocked, type UnitChange } from '../supplies/stock';
import { needsDensity, round3, UNITS, type Npk, type Unit } from '../supplies/units';

export interface PlanContext {
  /** The current instant, ISO 8601. */
  now: string;
  newId: () => string;
}

export type NewGarden = Pick<
  Garden,
  'name' | 'hardinessZone' | 'zipCode' | 'lat' | 'lon' | 'locationSource'
>;

const LOCATION_FIELDS = ['zipCode', 'lat', 'lon', 'locationSource'] as const;

/** The location fields that have a value, so that no record holds an empty one. */
const located = (input: NewGarden) =>
  Object.fromEntries(
    LOCATION_FIELDS.filter(field => input[field] !== undefined).map(field => [field, input[field]]),
  ) as Partial<NewGarden>;

export function planCreateGarden(gardens: Garden[], input: NewGarden, ctx: PlanContext): Change[] {
  if (gardens.some(g => !g.deletedAt)) throw new Error('This device already has a Garden');
  const garden: Garden = {
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    name: input.name,
    hardinessZone: input.hardinessZone,
    ...located(input),
  };
  // A deleted Garden is dropped: a backup holds exactly one (issue #121).
  return [
    ...gardens.map(old => ({ store: 'garden' as const, delete: old.id })),
    { store: 'garden', put: garden },
  ];
}

export function planUpdateGarden(gardens: Garden[], input: NewGarden, ctx: PlanContext): Change[] {
  const [garden] = gardens;
  if (!garden) throw new Error('There is no Garden to edit');
  const { name, hardinessZone } = input;
  // The form always holds the whole location, so what it leaves out is gone.
  const { zipCode, lat, lon, locationSource, ...kept } = garden;
  return [
    { store: 'garden', put: { ...kept, name, hardinessZone, ...located(input), updatedAt: ctx.now } },
  ];
}

export interface NewArea {
  name: string;
  kind: AreaKind;
  permacultureZone?: number;
  sheltered: boolean;
  heated: boolean;
  parentAreaId?: string;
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
  return {
    name,
    kind: input.kind,
    ...(zone !== undefined && { permacultureZone: zone }),
    sheltered: input.sheltered,
    heated: input.heated,
    ...(input.parentAreaId && { parentAreaId: input.parentAreaId }),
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

/**
 * Hides, or shows again, one clash in an Area (issue #82). The pair is two guide ids, whatever order they came
 * in, so it is the same pair for every Plant of those guides there. Hiding twice is the same as once.
 */
export function planSetPairHidden(areas: Area[], id: string, pair: string, hidden: boolean, ctx: PlanContext): Change[] {
  const area = alive(areas).find(a => a.id === id);
  if (!area) throw new Error('That Area does not exist');
  const key = pair.split('|').sort().join('|');
  if (!/^[^|]+\|[^|]+$/.test(key)) throw new Error('A pair is two guides');
  const kept = area.dismissedPairs.filter(p => p !== key);
  return [{ store: 'area', put: { ...area, dismissedPairs: hidden ? [...kept, key] : kept, updatedAt: ctx.now } }];
}

/**
 * For an Area made by mistake, or one no longer wanted (issue #181): it goes, with its soil tests, as
 * tombstones. An Area that still has Plants (removed ones too, since they keep their history there) or
 * Areas inside it is refused, so nothing is left pointing at nothing.
 */
export function planDeleteArea(
  areas: Area[],
  plants: Plant[],
  soilTests: SoilTest[],
  id: string,
  ctx: PlanContext,
): Change[] {
  const live = alive(areas);
  const area = live.find(a => a.id === id);
  if (!area) throw new Error('That Area does not exist');
  if (live.some(a => a.parentAreaId === id)) throw new Error('Delete or move the Areas inside it first');
  if (plants.some(p => !p.deletedAt && p.areaId === id)) {
    throw new Error('Delete or move its Plants first, including any you removed');
  }
  const gone = <R extends { deletedAt?: string; updatedAt: string }>(record: R): R => ({
    ...record,
    deletedAt: ctx.now,
    updatedAt: ctx.now,
  });
  return [
    { store: 'area', put: gone(area) },
    ...soilTests.filter(t => !t.deletedAt && t.areaId === id).map((t): Change => ({ store: 'soilTest', put: gone(t) })),
  ];
}

/** What the owner can edit on a Supply. The stock and its unit have their own commands. */
export interface SupplyDetails {
  name: string;
  category: SupplyCategory;
  density?: number;
  npk?: Npk;
  lowStockThreshold?: number;
  purchaseDate?: string;
  expiryDate?: string;
}

export interface NewSupply extends SupplyDetails {
  unit: Unit;
  quantity: number;
}

export interface Restock {
  amount: number;
  unit: Unit;
  boughtOn?: string;
}

/** The most stock one Supply can hold, in its own unit: far above any shed, well inside what a number keeps exactly (issue #190). */
export const MAX_STOCK = 1_000_000;

/** An amount of stock, as it will be kept. */
function stockAmount(amount: number, what: string) {
  if (!(Number.isFinite(amount) && amount >= 0 && amount <= MAX_STOCK)) {
    throw new Error(`${what} is a number from 0 to ${MAX_STOCK.toLocaleString('en-US')}`);
  }
  return round3(amount);
}

function checkUnit(unit: Unit) {
  if (!UNITS.includes(unit)) throw new Error('That is not a unit');
}

function checkDensity(density: number) {
  if (!(Number.isFinite(density) && density > 0)) throw new Error('A density is above 0');
}

function supplyDetails(input: SupplyDetails) {
  const name = input.name.trim();
  if (!name) throw new Error('A Supply needs a name');
  if (!SUPPLY_CATEGORIES.includes(input.category)) throw new Error('That is not a kind of Supply');
  const { category, density, npk, lowStockThreshold, purchaseDate, expiryDate } = input;
  if (density !== undefined) checkDensity(density);
  return {
    name,
    category,
    ...(density !== undefined && { density }),
    ...(npk && CATEGORIES[category].hasNpk && { npk }),
    ...(lowStockThreshold !== undefined && {
      lowStockThreshold: stockAmount(lowStockThreshold, 'The low-stock level'),
    }),
    ...(purchaseDate && { purchaseDate }),
    ...(expiryDate && { expiryDate }),
  };
}

function liveSupply(supplies: Supply[], id: string) {
  const supply = supplies.find(s => s.id === id && !s.deletedAt);
  if (!supply) throw new Error('That Supply does not exist');
  return supply;
}

const putSupply = (supply: Supply): Change[] => [{ store: 'supply', put: supply }];

export function planCreateSupply(input: NewSupply, ctx: PlanContext): Change[] {
  checkUnit(input.unit);
  return putSupply({
    id: ctx.newId(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    ...supplyDetails(input),
    unit: input.unit,
    quantity: stockAmount(input.quantity, 'A quantity'),
  });
}

export function planUpdateSupply(
  supplies: Supply[],
  id: string,
  input: SupplyDetails,
  ctx: PlanContext,
): Change[] {
  const { createdAt, unit, quantity } = liveSupply(supplies, id);
  return putSupply({
    id,
    createdAt,
    updatedAt: ctx.now,
    ...supplyDetails(input),
    unit,
    quantity,
  });
}

export function planRestock(
  supplies: Supply[],
  id: string,
  { amount, unit, boughtOn }: Restock,
  ctx: PlanContext,
): Change[] {
  const supply = liveSupply(supplies, id);
  if (!(Number.isFinite(amount) && amount > 0)) throw new Error('Add an amount more than 0');
  const quantity = restocked(supply, amount, unit);
  if (quantity === null) throw new Error('Restock with a unit of the same group');
  return putSupply({
    ...supply,
    quantity: stockAmount(quantity, 'The stock'),
    ...(boughtOn && { purchaseDate: boughtOn }),
    updatedAt: ctx.now,
  });
}

export function planStocktake(
  supplies: Supply[],
  id: string,
  quantity: number,
  ctx: PlanContext,
): Change[] {
  return putSupply({
    ...liveSupply(supplies, id),
    quantity: stockAmount(quantity, 'A quantity'),
    updatedAt: ctx.now,
  });
}

export function planChangeStockUnit(
  supplies: Supply[],
  id: string,
  change: UnitChange,
  ctx: PlanContext,
): Change[] {
  const supply = liveSupply(supplies, id);
  checkUnit(change.unit);
  if (change.density !== undefined) checkDensity(change.density);
  const next = inNewUnit(supply, change);
  if (!next) {
    throw new Error(
      needsDensity(supply.unit, change.unit)
        ? 'Converting needs to know what it weighs'
        : 'A count cannot be converted to or from a weight or volume',
    );
  }
  return putSupply({
    ...supply,
    ...next,
    ...(change.density !== undefined && { density: change.density }),
    unit: change.unit,
    updatedAt: ctx.now,
  });
}

export function planDeleteSupply(supplies: Supply[], id: string, ctx: PlanContext): Change[] {
  return putSupply({ ...liveSupply(supplies, id), deletedAt: ctx.now, updatedAt: ctx.now });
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
