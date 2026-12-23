// The stored shape of a Garden (issue #41). Each slice adds its own fields as it is built.
import type { STAGES, TASK_KINDS } from '../guides/constants';
import type { GuideContent } from '../guides/schema';
import type { Npk, Unit } from '../supplies/units';

export interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Set on a tombstone: the record was deleted and is kept so the deletion can sync. */
  deletedAt?: string;
}

export interface Garden extends StoredRecord {
  name: string;
  /** Empty until the owner chooses one: setup can be skipped (issue #118). */
  hardinessZone: string;
  /** The ZIP code the coordinates came from. */
  zipCode?: string;
  /** Where the Garden is, for weather (issue #50). Both or neither. */
  lat?: number;
  lon?: number;
  /** How the location was set: `manual` is by hand, a zone picked or coordinates typed. */
  locationSource?: LocationSource;
}

export const LOCATION_SOURCES = ['zip', 'device', 'manual'] as const;
export type LocationSource = (typeof LOCATION_SOURCES)[number];

/** One fixed, app-owned list (issue #56). A kind only presets Sheltered and Heated and shows container fields. */
export const AREA_KINDS = [
  'bed',
  'container',
  'indoorShelf',
  'greenhouse',
  'guild',
  'orchard',
  'other',
] as const;

export type AreaKind = (typeof AREA_KINDS)[number];

/** Soil an Area sets; anything left out is inherited from its parent Area. */
export interface SoilOverrides {
  ph?: number;
  texture?: string;
}

export interface Area extends StoredRecord {
  name: string;
  kind: AreaKind;
  /** 0 to 5, nearest the house first. Unset inherits from the parent Area. */
  permacultureZone?: number;
  /** Rain does not reach it. */
  sheltered: boolean;
  /** It is kept warm in winter: indoors, or a greenhouse with a heater. An unheated greenhouse is Sheltered but not Heated. */
  heated: boolean;
  /** One level of nesting: the parent has no parent of its own. */
  parentAreaId?: string;
  /** Only on a Container. */
  containerSize?: string;
  containerMaterial?: string;
  soil?: SoilOverrides;
  /** Companion and bad-neighbour warnings the owner dismissed here. Filled in by the Guild slice. */
  dismissedPairs: string[];
}

export type Plant = StoredRecord;
export type CustomPlantGuide = StoredRecord;
export type TaskKind = (typeof TASK_KINDS)[number];
export type Stage = (typeof STAGES)[number];

/** How a Task repeats (issue #44). The Plant Guide supplies the default per kind; a Plant can override it. */
export type Recurrence = NonNullable<NonNullable<GuideContent['tasks']>[TaskKind]>;

export const TASK_STATUSES = ['open', 'done', 'skipped', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Upcoming care for one Plant (issue #44). At most one is open per Plant and kind. */
export interface Task extends StoredRecord {
  plantId: string;
  kind: TaskKind;
  /** Local calendar date, YYYY-MM-DD. */
  dueDate: string;
  status: TaskStatus;
  /** Null for a one-off Task, which creates no next Task. */
  recurrence: Recurrence | null;
  /** Hidden from Today until this date, though still overdue from `dueDate`. */
  snoozedUntil?: string;
  /** The Log Entry that closed it as done. */
  logEntryId?: string;
}

/** Entries that record something other than care, and never touch Tasks. */
export const NON_TASK_LOG_KINDS = ['stage', 'move', 'note'] as const;

/** Care kinds that drive Tasks, plus entries that never touch them. */
export type LogKind = TaskKind | (typeof NON_TASK_LOG_KINDS)[number];

export const SUPPLY_CATEGORIES = [
  'fertilizer',
  'soil',
  'amendment',
  'pesticide',
  'tool',
  'container',
  'other',
] as const;

export type SupplyCategory = (typeof SUPPLY_CATEGORIES)[number];

/** One item in the Shed (issue #45). */
export interface Supply extends StoredRecord {
  name: string;
  category: SupplyCategory;
  /** The stock unit, which `quantity` and `lowStockThreshold` are in. */
  unit: Unit;
  /** A stored counter, never below 0. */
  quantity: number;
  /** Grams per mL, what takes an amount between mass and volume. */
  density?: number;
  npk?: Npk;
  /** At or under it the Shed says the Supply is low. */
  lowStockThreshold?: number;
  /** Local calendar dates, YYYY-MM-DD. */
  purchaseDate?: string;
  expiryDate?: string;
}
export type SoilTest = StoredRecord;

export interface LogEntry extends StoredRecord {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  kind: LogKind;
  plantId?: string;
  taskId?: string;
  supplyId?: string;
  /** Set when "Count rain as watering" wrote it. */
  source?: 'rain';
  note?: string;
}

export interface Records {
  garden: Garden;
  area: Area;
  plant: Plant;
  customPlantGuide: CustomPlantGuide;
  task: Task;
  logEntry: LogEntry;
  supply: Supply;
  soilTest: SoilTest;
}

export type StoreName = keyof Records;

export const STORE_NAMES: readonly StoreName[] = [
  'garden',
  'area',
  'plant',
  'customPlantGuide',
  'task',
  'logEntry',
  'supply',
  'soilTest',
];

/** One write a command wants made. */
export type Change =
  | { [S in StoreName]: { store: S; put: Records[S] } }[StoreName]
  | { store: StoreName; delete: string };
