// The only module that touches IndexedDB. Each command is one transaction: read, plan, write,
// and only after the commit is memory updated.
import { format } from 'date-fns';
import { openDB, type IDBPDatabase, type IDBPTransaction } from 'idb';
import { planImport, type ImportMode } from './merge';
import {
  planCreateSoilTest,
  planDeleteSoilTest,
  planUpdateSoilTest,
  type NewSoilTest,
} from './soilPlanners';
import {
  planArchiveCustomGuide,
  planCreateCustomGuide,
  planDeleteCustomGuide,
  planUpdateCustomGuide,
} from './guidePlanners';
import {
  planAddPlant,
  planCareForArea,
  planCareForPlant,
  planCareForPlants,
  planCountRainFor,
  planSkipTasks,
  planSnoozeTasks,
  planUndoSkip,
  planUnsnooze,
  planUndoLogs,
  planDeletePlant,
  planRemovePlant,
  planRestorePlant,
  planSetStage,
  planUpdatePlant,
  type CareInput,
  type GuideTasks,
  type NewPlant,
  type PlantDetails,
  type Removal,
} from './plantPlanners';
import { planDismissShortfall, type DrawInput } from './draw';
import type { GuideContent } from '../guides/schema';
import { toLocalDate } from '../scheduling/dates';
import {
  latestVersion,
  MIGRATIONS,
  UpdateRequiredError,
  type Migration,
  type Snapshot,
} from './migrations';
import {
  planCreateArea,
  planDeleteArea,
  planSetPairHidden,
  planCreateGarden,
  planChangeStockUnit,
  planCreateSupply,
  planDeleteSupply,
  planErase,
  planPurge,
  planRestock,
  planStocktake,
  planUpdateArea,
  planUpdateGarden,
  planUpdateSupply,
  type NewArea,
  type NewGarden,
  type NewSupply,
  type Restock,
  type SupplyDetails,
  type PlanContext,
} from './planners';
import {
  STORE_NAMES,
  type Area,
  type Change,
  type CustomPlantGuide,
  type Garden,
  type LogEntry,
  type Plant,
  type Records,
  type SoilTest,
  type Stage,
  type StoreName,
  type StoredRecord,
  type Supply,
} from './records';
import type { UnitChange } from '../supplies/stock';
import { planSync, type RemoteFile, type SyncPlan } from '../sync/plan';

/** Every store but Log Entry, which grows without bound and is queried on demand. */
export type MemoryStoreName = Exclude<StoreName, 'logEntry'>;

const MEMORY_STORES: readonly MemoryStoreName[] = [
  'garden',
  'area',
  'plant',
  'customPlantGuide',
  'task',
  'supply',
  'soilTest',
];

export { UpdateRequiredError };

export type StoreStatus = 'ready' | 'update-required' | 'unavailable';

/** The part of the Web Locks API the store uses. */
export interface Locks {
  request(
    name: string,
    options: { ifAvailable: boolean },
    run: (lock: unknown) => Promise<void>,
  ): Promise<unknown>;
}

export interface StoreOptions {
  name?: string;
  migrations?: readonly Migration[];
  now?: () => Date;
  locks?: Locks;
  /** Called after the owner's own command commits; not after an import, an erase or housekeeping. */
  onUserChange?: (now: string) => void;
  /** When this device last finished a Drive sync, or null if it never has: a deletion not yet carried to the Drive is kept. */
  lastSyncAt?: () => string | null;
}

type UpgradeTransaction = IDBPTransaction<unknown, string[], 'versionchange'>;

async function upgrade(
  db: IDBPDatabase,
  oldVersion: number,
  tx: UpgradeTransaction,
  migrations: readonly Migration[],
) {
  for (const step of migrations) {
    if (step.version <= oldVersion) continue;
    step.structure?.(db);
    // A database being created has no records to rewrite.
    if (oldVersion > 0 && step.data) await rewrite(tx, step.data);
  }
}

async function rewrite(tx: UpgradeTransaction, data: NonNullable<Migration['data']>) {
  const entries = await Promise.all(
    STORE_NAMES.map(async name => [name, await tx.objectStore(name).getAll()] as const),
  );
  const next = data(Object.fromEntries(entries) as Snapshot);
  for (const name of STORE_NAMES) {
    const store = tx.objectStore(name);
    await store.clear();
    for (const record of next[name]) await store.put(record);
  }
}

type Written = { store: StoreName; id: string };

export type GardenStore = Awaited<ReturnType<typeof openGardenStore>>;

export async function openGardenStore({
  name = 'plant-dashboard',
  migrations = MIGRATIONS,
  now = () => new Date(),
  locks = globalThis.navigator?.locks,
  onUserChange,
  lastSyncAt = () => null,
}: StoreOptions = {}) {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  let status: StoreStatus = 'ready';
  const setStatus = (next: StoreStatus) => {
    status = next;
    notify();
  };

  const db = await openDB(name, latestVersion(migrations), {
    upgrade(db, oldVersion, _newVersion, tx) {
      // Aborting rolls the whole upgrade back, so the old version stays untouched.
      tx.done.catch(() => {});
      upgrade(db, oldVersion, tx, migrations).catch(() => tx.abort());
    },
    blocking(_current, _blocked, event) {
      // A newer version of the app is waiting to upgrade: get out of its way.
      (event.target as IDBDatabase).close();
      setStatus('update-required');
    },
    terminated() {
      setStatus('unavailable');
    },
  }).catch(error => {
    throw error.name === 'VersionError' ? new UpdateRequiredError() : error;
  });

  // Tells other tabs which records to re-read after a commit. Listening starts before the
  // first load, so a write made while loading is not missed.
  const channel = new BroadcastChannel(name);
  let loaded: () => void;
  const firstLoad = new Promise<void>(resolve => (loaded = resolve));
  // A hidden tab does not read: a phone can freeze one partway through, and its open transaction
  // then holds up every write in the other windows. It catches up when it is looked at again.
  const unread = new Map<string, Written>();
  async function catchUp() {
    await firstLoad;
    if (status !== 'ready' || document.visibilityState === 'hidden' || unread.size === 0) return;
    const written = [...unread.values()];
    unread.clear();
    const changes = await Promise.all(written.map(reread));
    changes.forEach(remember);
    notify();
  }
  channel.onmessage = ({ data }: MessageEvent<Written[]>) => {
    for (const written of data) unread.set(`${written.store} ${written.id}`, written);
    void catchUp();
  };
  const onVisibilityChange = () => void catchUp();
  document.addEventListener('visibilitychange', onVisibilityChange);

  async function reread({ store, id }: Written): Promise<Change> {
    const record = await db.get(store, id);
    return record ? ({ store, put: record } as Change) : { store, delete: id };
  }

  const memory = new Map<MemoryStoreName, readonly StoredRecord[]>();
  for (const storeName of MEMORY_STORES) {
    const records: StoredRecord[] = await db.getAll(storeName);
    memory.set(storeName, records.filter(record => !record.deletedAt));
  }

  const idOf = (change: Change) => ('put' in change ? change.put.id : change.delete);

  function remember(change: Change) {
    if (change.store === 'logEntry') return;
    const id = idOf(change);
    const others = memory.get(change.store)!.filter(record => record.id !== id);
    const live = 'put' in change && !change.put.deletedAt;
    memory.set(change.store, live ? [...others, change.put] : others);
  }

  async function execute<S extends StoreName>(
    storeNames: S[],
    plan: (records: { [K in S]: Records[K][] }, ctx: PlanContext) => Change[],
    { user = true } = {},
  ) {
    if (status === 'update-required') throw new UpdateRequiredError();
    if (status === 'unavailable') throw new Error('Storage unavailable');
    const tx = db.transaction(storeNames, 'readwrite');
    // A failure surfaces from the request or planner that caused it, not from here.
    tx.done.catch(() => {});
    try {
      const records = Object.fromEntries(
        await Promise.all(
          storeNames.map(async s => [s, await tx.objectStore(s).getAll()] as const),
        ),
      ) as { [K in S]: Records[K][] };
      const changes = plan(records, {
        now: now().toISOString(),
        newId: () => crypto.randomUUID(),
      });
      for (const change of changes) {
        const target = tx.objectStore(change.store as S);
        if ('put' in change) await target.put!(change.put);
        else await target.delete!(change.delete);
      }
      await tx.done;
      changes.forEach(remember);
      notify();
      channel.postMessage(changes.map(change => ({ store: change.store, id: idOf(change) })));
      if (user) onUserChange?.(now().toISOString());
      return changes;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // already finished
      }
      throw error;
    }
  }

  async function purge() {
    const key = `${name}:purged-on`;
    const today = format(now(), 'yyyy-MM-dd');
    if (localStorage.getItem(key) === today) return;
    // A deletion the Drive has not been told of yet is kept (issue #84).
    await execute([...STORE_NAMES], (records, ctx) =>
      planPurge(records, { now: ctx.now, lastSyncAt: lastSyncAt() }),
      { user: false },
    );
    localStorage.setItem(key, today);
  }

  async function purgeUnderLock() {
    if (!locks) return purge();
    await locks.request(`${name}:sync-purge`, { ifAvailable: true }, async lock => {
      if (lock) await purge();
    });
  }

  loaded!();

  // Housekeeping: a failure must not keep the owner out of the Garden. The next open retries.
  await purgeUnderLock().catch(error => console.warn('Tombstone purge failed', error));

  return {
    getSnapshot<S extends MemoryStoreName>(storeName: S) {
      return memory.get(storeName) as readonly Records[S][];
    },

    getStatus: () => status,

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Every record of every store, tombstones included: what an export writes. */
    async readSnapshot(): Promise<Snapshot> {
      const tx = db.transaction([...STORE_NAMES]);
      const entries = await Promise.all(
        STORE_NAMES.map(async name => [name, await tx.objectStore(name).getAll()] as const),
      );
      return Object.fromEntries(entries) as Snapshot;
    },

    /** One transaction: either the whole file is written or nothing is. */
    async importSnapshot(file: Snapshot, mode: ImportMode) {
      return execute(
        [...STORE_NAMES],
        (records, ctx) => planImport(records as Snapshot, file, mode, ctx),
        { user: false },
      );
    },

    /**
     * One Drive sync run's merge (issue #84): planned and written in one transaction, so an edit made while the Drive was
     * being read is not written over. Not a change the owner made, so it does not count against the backup. The upload,
     * if one is needed, is in the returned plan.
     */
    async syncWith(file: RemoteFile | null, { deviceId, lastSyncedAt }: { deviceId: string; lastSyncedAt: string | null }) {
      let plan!: SyncPlan;
      await execute(
        [...STORE_NAMES],
        (records, ctx) => {
          plan = planSync(records as Snapshot, file, { now: ctx.now, deviceId, lastSyncedAt });
          return plan.kind === 'merged' || plan.kind === 'restore' ? plan.changes : [];
        },
        { user: false },
      );
      return plan;
    },

    /** Removes everything from this device. */
    async eraseAll() {
      await execute([...STORE_NAMES], records => planErase(records), { user: false });
    },

    async logEntriesFor(plantId: string) {
      // Every date string sorts between '' and the highest code unit.
      const range = IDBKeyRange.bound([plantId, ''], [plantId, '\uffff']);
      const entries: LogEntry[] = await db.getAllFromIndex('logEntry', 'plantId+date', range);
      return entries.filter(entry => !entry.deletedAt);
    },

    /** Log Entries dated on or after `since`, newest first: what suggestions and the producing count read. */
    async recentLog(since: string) {
      const entries: LogEntry[] = await db.getAllFromIndex('logEntry', 'date', IDBKeyRange.lowerBound(since));
      return entries.filter(entry => !entry.deletedAt);
    },

    /** The Garden and its starter Areas: one transaction, so setup never half happens. */
    async createGarden(input: NewGarden, areas: readonly NewArea[] = []) {
      const changes = await execute(['garden', 'area'], (records, ctx) => [
        ...planCreateGarden(records.garden, input, ctx),
        ...areas.flatMap(area => planCreateArea(records.area, area, ctx)),
      ]);
      const written = changes.find(change => change.store === 'garden' && 'put' in change);
      return (written as { put: Garden }).put;
    },

    async updateGarden(input: NewGarden) {
      await execute(['garden'], ({ garden }, ctx) => planUpdateGarden(garden, input, ctx));
    },

    async createArea(input: NewArea) {
      const [change] = await execute(['area'], ({ area }, ctx) => planCreateArea(area, input, ctx));
      return (change as { put: Area }).put;
    },

    async updateArea(id: string, input: NewArea) {
      await execute(['area'], ({ area }, ctx) => planUpdateArea(area, id, input, ctx));
    },

    async setPairHidden(areaId: string, pair: string, hidden: boolean) {
      await execute(['area'], ({ area }, ctx) => planSetPairHidden(area, areaId, pair, hidden, ctx));
    },

    /** Brings back every clash hidden in an Area. */
    async showHiddenPairs(areaId: string) {
      await execute(['area'], ({ area }, ctx) => {
        const found = area.find(a => a.id === areaId && !a.deletedAt);
        if (!found) throw new Error('That Area does not exist');
        return [{ store: 'area', put: { ...found, dismissedPairs: [], updatedAt: ctx.now } }];
      });
    },

    async deleteArea(id: string) {
      await execute(['area', 'plant', 'soilTest'], ({ area, plant, soilTest }, ctx) =>
        planDeleteArea(area, plant, soilTest, id, ctx),
      );
    },

    async createSupply(input: NewSupply) {
      const [change] = await execute(['supply'], (_, ctx) => planCreateSupply(input, ctx));
      return (change as { put: Supply }).put;
    },

    async updateSupply(id: string, input: SupplyDetails) {
      await execute(['supply'], ({ supply }, ctx) => planUpdateSupply(supply, id, input, ctx));
    },

    async restockSupply(id: string, restock: Restock) {
      await execute(['supply'], ({ supply }, ctx) => planRestock(supply, id, restock, ctx));
    },

    async stocktakeSupply(id: string, quantity: number) {
      await execute(['supply'], ({ supply }, ctx) => planStocktake(supply, id, quantity, ctx));
    },

    async changeSupplyUnit(id: string, change: UnitChange) {
      await execute(['supply'], ({ supply }, ctx) => planChangeStockUnit(supply, id, change, ctx));
    },

    async deleteSupply(id: string) {
      await execute(['supply'], ({ supply }, ctx) => planDeleteSupply(supply, id, ctx));
    },

    async createSoilTest(input: NewSoilTest) {
      const [change] = await execute(['soilTest', 'area'], ({ area }, ctx) =>
        planCreateSoilTest(area, input, toLocalDate(now()), ctx),
      );
      return (change as { put: SoilTest }).put;
    },

    async updateSoilTest(id: string, input: NewSoilTest) {
      await execute(['soilTest', 'area'], ({ soilTest, area }, ctx) =>
        planUpdateSoilTest(soilTest, area, id, input, toLocalDate(now()), ctx),
      );
    },

    async deleteSoilTest(id: string) {
      await execute(['soilTest'], ({ soilTest }, ctx) => planDeleteSoilTest(soilTest, id, ctx));
    },

    async createCustomGuide(content: GuideContent, copiedFrom?: CustomPlantGuide['copiedFrom']) {
      const [change] = await execute(['customPlantGuide'], (_, ctx) => planCreateCustomGuide(content, copiedFrom, ctx));
      return (change as { put: CustomPlantGuide }).put;
    },

    async updateCustomGuide(id: string, content: GuideContent) {
      await execute(['customPlantGuide'], ({ customPlantGuide }, ctx) =>
        planUpdateCustomGuide(customPlantGuide, id, content, ctx),
      );
    },

    async archiveCustomGuide(id: string, archived: boolean) {
      await execute(['customPlantGuide'], ({ customPlantGuide }, ctx) =>
        planArchiveCustomGuide(customPlantGuide, id, archived, ctx),
      );
    },

    async deleteCustomGuide(id: string) {
      await execute(['customPlantGuide', 'plant'], ({ customPlantGuide, plant }, ctx) =>
        planDeleteCustomGuide(customPlantGuide, plant, id, ctx),
      );
    },

    /** A Plant from a guide, with the Tasks the guide starts it with. */
    async addPlant(input: NewPlant, guideTasks: GuideTasks) {
      const changes = await execute(['plant', 'area', 'task'], ({ area }, ctx) =>
        planAddPlant(area, input, guideTasks, toLocalDate(now()), ctx),
      );
      return (changes.find(c => c.store === 'plant') as { put: Plant }).put;
    },

    async updatePlant(id: string, details: PlantDetails) {
      await execute(['plant', 'area'], ({ plant, area }, ctx) =>
        planUpdatePlant(plant, area, id, details, ctx),
      );
    },

    async setPlantStage(id: string, stage: Stage, guideTasks: GuideTasks) {
      await execute(['plant', 'task', 'logEntry'], ({ plant, task, logEntry }, ctx) =>
        planSetStage(plant, task, logEntry, id, stage, guideTasks, toLocalDate(now()), ctx),
      );
    },

    async removePlant(id: string, removal: Removal) {
      await execute(['plant', 'task'], ({ plant, task }, ctx) =>
        planRemovePlant(plant, task, id, removal, toLocalDate(now()), ctx),
      );
    },

    async restorePlant(id: string, guideTasks: GuideTasks) {
      await execute(['plant', 'task', 'logEntry'], ({ plant, task, logEntry }, ctx) =>
        planRestorePlant(plant, task, logEntry, id, guideTasks, toLocalDate(now()), ctx),
      );
    },

    /** Care done, from a Task or not. Returns the Log Entry's id, for an undo. */
    async logCare(plantId: string, care: CareInput, guideTasks: GuideTasks, draw?: DrawInput) {
      const changes = await execute(['plant', 'task', 'logEntry', 'supply'], ({ plant, task, logEntry, supply }, ctx) =>
        planCareForPlant(plant, task, logEntry, plantId, care, guideTasks, toLocalDate(now()), ctx, draw && { ...draw, supplies: supply }),
      );
      return (changes.find(c => c.store === 'logEntry') as { put: LogEntry }).put.id;
    },

    /** One entry per Plant growing in the Area. Returns their ids. */
    async logAreaCare(
      areaId: string,
      care: CareInput,
      guideTasksOf: (guideId: string) => GuideTasks,
      draw?: DrawInput,
    ) {
      const changes = await execute(['plant', 'task', 'logEntry', 'supply'], ({ plant, task, logEntry, supply }, ctx) =>
        planCareForArea(plant, task, logEntry, areaId, care, guideTasksOf, toLocalDate(now()), ctx, draw && { ...draw, supplies: supply }),
      );
      return changes.flatMap(c => (c.store === 'logEntry' && 'put' in c ? [c.put.id] : []));
    },

    /** The same care for chosen Plants, from Today's "Done rest". Returns the entries' ids. */
    async logCareForPlants(
      plantIds: string[],
      care: CareInput,
      guideTasksOf: (guideId: string) => GuideTasks,
      draw?: DrawInput,
    ) {
      const changes = await execute(['plant', 'task', 'logEntry', 'supply'], ({ plant, task, logEntry, supply }, ctx) =>
        planCareForPlants(plant, task, logEntry, plantIds, care, guideTasksOf, toLocalDate(now()), ctx, draw && { ...draw, supplies: supply }),
      );
      return changes.flatMap(c => (c.store === 'logEntry' && 'put' in c ? [c.put.id] : []));
    },

    /** Rain-marked entries for the day it fell. Returns their ids, for Undo. */
    async countRain(date: string, guideTasksOf: (guideId: string) => GuideTasks) {
      const changes = await execute(['plant', 'area', 'task', 'logEntry'], ({ plant, area, task, logEntry }, ctx) =>
        planCountRainFor(plant, area, task, logEntry, date, guideTasksOf, toLocalDate(now()), ctx),
      );
      return changes.flatMap(c => (c.store === 'logEntry' && 'put' in c ? [c.put.id] : []));
    },

    async skipTasks(taskIds: string[], guideTasksOf: (guideId: string) => GuideTasks) {
      await execute(['plant', 'task'], ({ plant, task }, ctx) =>
        planSkipTasks(plant, task, taskIds, guideTasksOf, toLocalDate(now()), ctx),
      );
    },

    async undoSkip(taskIds: string[]) {
      await execute(['task'], ({ task }, ctx) => planUndoSkip(task, taskIds, ctx));
    },

    async snoozeTasks(taskIds: string[], until: string) {
      await execute(['task'], ({ task }, ctx) =>
        planSnoozeTasks(task, taskIds, until, toLocalDate(now()), ctx),
      );
    },

    async undoSnooze(previous: Record<string, string | undefined>) {
      await execute(['task'], ({ task }, ctx) => planUnsnooze(task, previous, ctx));
    },

    async undoLog(entryIds: string[]) {
      await execute(['task', 'logEntry', 'supply'], ({ task, logEntry, supply }, ctx) =>
        planUndoLogs(task, logEntry, supply, entryIds, ctx),
      );
    },

    async dismissShortfall(entryId: string) {
      await execute(['logEntry'], ({ logEntry }, ctx) => planDismissShortfall(logEntry, entryId, ctx));
    },

    async deletePlant(id: string) {
      await execute(['plant', 'task', 'logEntry', 'supply'], ({ plant, task, logEntry, supply }, ctx) =>
        planDeletePlant(plant, task, logEntry, supply, id, ctx),
      );
    },

    close() {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      channel.close();
      db.close();
    },
  };
}
