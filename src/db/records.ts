// The stored shape of a Garden (issue #41). Each slice adds its own fields as it is built.
import type { STAGES, TASK_KINDS } from '../guides/constants';
import type { GuideContent } from '../guides/schema';

export interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Set on a tombstone: the record was deleted and is kept so the deletion can sync. */
  deletedAt?: string;
}

export interface Garden extends StoredRecord {
  name: string;
  hardinessZone: string;
}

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

export type Supply = StoredRecord;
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
