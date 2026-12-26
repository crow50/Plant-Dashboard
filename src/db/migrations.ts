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
        // Text, as version 2 kept it: version 3 reads it into a size and a material.
        container: {
          ...(area.containerSize && { size: area.containerSize }),
          ...(area.containerMaterial && { material: area.containerMaterial }),
        } as unknown as (typeof plant)['container'],
      };
    }),
  };
}

/** Units people type for a container, by what they mean. */
const UNIT_WORDS: [RegExp, 'gallon' | 'liter' | 'quart' | 'pint' | 'inch' | 'cm'][] = [
  [/^(gal|gals|gallon|gallons|g)$/, 'gallon'],
  [/^(l|liter|liters|litre|litres)$/, 'liter'],
  [/^(qt|qts|quart|quarts)$/, 'quart'],
  [/^(pt|pts|pint|pints)$/, 'pint'],
  [/^(in|inch|inches|")$/, 'inch'],
  [/^(cm|centimeter|centimeters|centimetre|centimetres)$/, 'cm'],
];

/** "5 gal", "12 inch", `10"`: a whole number and a unit it knows, or undefined (so the words are kept). */
export function readContainerSize(text: string): { amount: number; unit: 'gallon' | 'liter' | 'quart' | 'pint' | 'inch' | 'cm' } | undefined {
  const match = text.trim().toLowerCase().match(/^(\d+)\s*([a-z"]+)\s*(?:pot|container)?$/);
  if (!match) return undefined;
  const amount = Number(match[1]);
  const unit = UNIT_WORDS.find(([words]) => words.test(match[2]))?.[1];
  return unit && Number.isSafeInteger(amount) && amount >= 1 ? { amount, unit } : undefined;
}

const MATERIAL_WORDS: [RegExp, 'fabric' | 'plastic' | 'clay' | 'ceramic' | 'wood' | 'metal' | 'concrete' | 'other'][] = [
  [/\b(fabric|felt|cloth|canvas|grow ?bag)\b/, 'fabric'],
  [/\b(plastic|poly|polypropylene|resin|nursery)\b/, 'plastic'],
  [/\b(clay|terracotta|terra cotta|earthenware)\b/, 'clay'],
  [/\b(ceramic|glazed|porcelain|stoneware)\b/, 'ceramic'],
  [/\b(wood|wooden|cedar|barrel|timber)\b/, 'wood'],
  [/\b(metal|steel|iron|tin|galvanized|galvanised|aluminum|aluminium|copper)\b/, 'metal'],
  [/\b(concrete|cement)\b/, 'concrete'],
];

/** "Terracotta" is clay; "bamboo" is not a material it knows, so undefined (the words are kept). */
export function readContainerMaterial(text: string) {
  const lower = text.trim().toLowerCase();
  if (lower === 'other') return 'other' as const;
  return MATERIAL_WORDS.find(([words]) => words.test(lower))?.[1];
}

/**
 * Version 3 (issue #206): a container's size is a whole number and a unit, its material a choice. What was
 * typed in version 2 is read into those where it can be; the rest is kept, as written, in `note`.
 */
function structuredContainers(snapshot: Snapshot): Snapshot {
  if (!snapshot.plant.some(p => p.container)) return snapshot;
  return {
    ...snapshot,
    plant: snapshot.plant.map(plant => {
      if (!plant.container) return plant;
      const { size, material, ...rest } = plant.container as unknown as { size?: unknown; material?: unknown; note?: string };
      const keep: string[] = rest.note ? [rest.note] : [];
      const next: Record<string, unknown> = { ...rest };
      delete next.note;
      if (typeof size === 'string' && size.trim()) {
        const read = readContainerSize(size);
        if (read) next.size = read;
        else keep.push(size.trim());
      } else if (size && typeof size === 'object') next.size = size;
      if (typeof material === 'string' && material.trim()) {
        const read = readContainerMaterial(material);
        if (read && read !== 'other') next.material = read;
        else keep.push(material.trim());
      } else if (typeof material === 'string') {
        // empty: nothing to keep
      } else if (material) next.material = material;
      if (keep.length > 0) next.note = keep.join('; ');
      return { ...plant, container: next };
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
  {
    version: 3,
    data: structuredContainers,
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
