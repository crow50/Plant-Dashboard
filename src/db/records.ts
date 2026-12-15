// The stored shape of a Garden (issue #41). Each slice adds its own fields as it is built.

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

export type Area = StoredRecord;
export type Plant = StoredRecord;
export type CustomPlantGuide = StoredRecord;
export type Task = StoredRecord;
export type Supply = StoredRecord;
export type SoilTest = StoredRecord;

export interface LogEntry extends StoredRecord {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  plantId?: string;
  taskId?: string;
  supplyId?: string;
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
