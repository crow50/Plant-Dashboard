// Pure command planners: records in, changes out. No IndexedDB and no clock.
import type { Change, Garden, Records, StoreName, StoredRecord } from './records';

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
