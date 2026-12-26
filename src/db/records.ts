// The stored shape of a Garden (issue #41). Each slice adds its own fields as it is built.
import type { LAYERS, STAGES, TASK_KINDS } from '../guides/constants';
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

/**
 * One fixed, app-owned list (issue #56). A kind only presets Sheltered and Heated. Areas are places: how a
 * Plant is grown, in a pot or in the ground, is the Plant's own (issue #203).
 */
export const AREA_KINDS = [
  'bed',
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
  soil?: SoilOverrides;
  /** Companion and bad-neighbour warnings the owner dismissed here. Filled in by the Guild slice. */
  dismissedPairs: string[];
}


/** A Plant Guide the owner made, private to them and fully editable (issue #158). */
export interface CustomPlantGuide extends StoredRecord {
  content: GuideContent;
  /** Hidden when adding a Plant. A guide still used by a Plant can be archived, never deleted. */
  archived?: boolean;
  /** For an editable copy of a built-in guide: which one, and its revision then. The copy does not follow later changes. */
  copiedFrom?: { guideId: string; revision: number };
}
export type TaskKind = (typeof TASK_KINDS)[number];
export type Stage = (typeof STAGES)[number];
export type Layer = (typeof LAYERS)[number];

/** Why a Plant left the Garden (issue #72). Leaving is never a Stage. */
export const REMOVAL_REASONS = ['died', 'finished', 'moved', 'other'] as const;
export type RemovalReason = (typeof REMOVAL_REASONS)[number];

/** How big a container is. Inch and cm are the width across, for a pot sold by its diameter (issue #206). */
export const CONTAINER_UNITS = ['gallon', 'liter', 'quart', 'pint', 'inch', 'cm'] as const;
export type ContainerUnit = (typeof CONTAINER_UNITS)[number];

/** What a container is made of: how fast it dries out depends on it, so it is a choice and not free text (issue #206). */
export const CONTAINER_MATERIALS = ['fabric', 'plastic', 'clay', 'ceramic', 'wood', 'metal', 'concrete', 'other'] as const;
export type ContainerMaterial = (typeof CONTAINER_MATERIALS)[number];

/**
 * How a Plant grown in a pot or other container is kept (issue #203). A Plant in the ground has none.
 * Anything it sets (rain reaching it, its soil) is read before the Area's own; anything it leaves out
 * comes from the Area.
 */
export interface PlantContainer {
  /** A whole number and its unit: 5 gallon, 20 liter, 12 inch across. */
  size?: { amount: number; unit: ContainerUnit };
  material?: ContainerMaterial;
  /** What an earlier version let the owner type that is not a size or material above ("1.5 gallon", "bamboo"), kept as written. */
  note?: string;
  /** The pot is under cover or not, whatever the Area says: rain does not reach it. */
  sheltered?: boolean;
  /** The potting mix's own soil, over the Area's. */
  ph?: number;
  texture?: string;
}

/** One thing the owner grows: a tree, or a patch of the same thing (issue #72). Always something they have. */
export interface Plant extends StoredRecord {
  /** The Plant Guide it was added from: a built-in guide's id, later a Custom Plant Guide's. */
  guideId: string;
  areaId: string;
  /** What the owner calls it; starts as the guide's name. */
  name: string;
  stage: Stage;
  /** Overrides the guide's Layer. */
  layer?: Layer;
  /** Local calendar date, YYYY-MM-DD. */
  addedOn: string;
  /** Set when it left the Garden; the Plant and its Log Entries are kept. */
  removedOn?: string;
  removalReason?: RemovalReason;
  /** Set when it is grown in a container; none means in the ground. */
  container?: PlantContainer;
}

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

export const SOIL_METHODS = ['kit', 'lab'] as const;
export type SoilMethod = (typeof SOIL_METHODS)[number];

/** A dated reading of an Area's soil (issue #81). At least one reading; nothing is advised from it. */
export interface SoilTest extends StoredRecord {
  areaId: string;
  /** Local calendar date the soil was tested, YYYY-MM-DD. */
  date: string;
  /** 0 to 14. */
  ph?: number;
  /** Nutrient levels in parts per million, as the kit or lab reports them. */
  nitrogenPpm?: number;
  phosphorusPpm?: number;
  potassiumPpm?: number;
  /** Percent, 0 to 100. */
  organicMatter?: number;
  texture?: string;
  method: SoilMethod;
  /** The lab's name, when it was a lab. */
  lab?: string;
  note?: string;
}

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
  /** On a harvest: which part of the Plant (a guide's `harvest.parts[].part`) and how much of it. */
  part?: string;
  amount?: number;
  unit?: Unit;
  /** On a feed or amend that drew from the Shed (issue #77): what was typed, and what left the stock. */
  drawn?: { amount: number; unit: Unit };
  /** In the Supply's own unit: exactly what came off its stock, which an undo gives back. */
  stockDrawn?: number;
  /** In the Supply's own unit: what the Shed did not have. The stock floors at 0. */
  shortfall?: number;
  /** The owner dismissed the shortfall note; the record stays. */
  shortfallDismissed?: boolean;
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
