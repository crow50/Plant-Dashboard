// The one schema chain. The IndexedDB version is the schemaVersion (issue #52).
import type { IDBPDatabase } from 'idb';
import type { Records, StoreName } from './records';

/** Every record of every store, as held by the database or an exported file. */
export type Snapshot = { [S in StoreName]: Records[S][] };

/** The data is from a newer version of the app, which this one must not touch. */
export class UpdateRequiredError extends Error {
  constructor() {
    super('Update required');
    this.name = 'UpdateRequiredError';
  }
}

export interface Migration {
  version: number;
  /** Store and index changes, run inside the upgrade transaction. */
  structure?: (db: IDBPDatabase) => void;
  /** Pure data change, applied to the database on upgrade and to an older file on import. */
  data?: (snapshot: Snapshot) => Snapshot;
}

/**
 * Version 2 (issue #203): a container is how a Plant is grown, not a kind of Area. Each Plant in a container
 * Area takes the Area's size and material; the Area becomes a plain place of kind "other", keeping its
 * name, zone, shelter and soil. Written against the shapes of version 1, which it reads loosely.
 */
function containersToPlants(snapshot: Snapshot): Snapshot {
  type OldArea = { id: string; kind: string; containerSize?: string; containerMaterial?: string };
  const old = snapshot.area as unknown as OldArea[];
  const containers = new Map(old.filter(a => a.kind === 'container').map(a => [a.id, a]));
  if (containers.size === 0) return snapshot;
  return {
    ...snapshot,
    area: snapshot.area.map(area => {
      if (!containers.has(area.id)) return area;
      const { containerSize: _size, containerMaterial: _material, ...rest } = area as unknown as Record<string, unknown>;
      return { ...rest, kind: 'other' } as unknown as (typeof snapshot.area)[number];
    }),
    plant: snapshot.plant.map(plant => {
      const area = containers.get(plant.areaId);
      if (!area || plant.container) return plant;
      return {
        ...plant,
        container: {
          ...(area.containerSize && { size: area.containerSize }),
          ...(area.containerMaterial && { material: area.containerMaterial }),
        },
      };
    }),
  };
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    structure(db) {
      // Written out, not STORE_NAMES: a released step never changes.
      const stores = [
        'garden',
        'area',
        'plant',
        'customPlantGuide',
        'task',
        'logEntry',
        'supply',
        'soilTest',
      ];
      for (const name of stores) {
        const store = db.createObjectStore(name, { keyPath: 'id' });
        if (name === 'logEntry') {
          store.createIndex('plantId+date', ['plantId', 'date']);
          for (const field of ['date', 'supplyId', 'taskId']) store.createIndex(field, field);
        } else {
          store.createIndex('updatedAt', 'updatedAt');
        }
      }
    },
  },
  {
    version: 2,
    data: containersToPlants,
  },
];

export const latestVersion = (chain: readonly Migration[]) => chain[chain.length - 1].version;

export function migrateSnapshot(
  snapshot: Snapshot,
  fromVersion: number,
  chain: readonly Migration[] = MIGRATIONS,
): Snapshot {
  if (fromVersion > latestVersion(chain)) throw new UpdateRequiredError();
  return chain
    .filter(step => step.version > fromVersion)
    .reduce((current, step) => step.data?.(current) ?? current, snapshot);
}
