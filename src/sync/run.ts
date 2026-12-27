// One Drive sync run (issue #84): pull the Drive file, merge it into this device and write the merge in one transaction
// (`store.syncWith`, using the planner from #270), and upload only if the Drive lacks something. The rules are in `plan.ts`;
// this is the order of the steps, and the care taken at each: an unreadable file is never written over, and a write made by
// another phone between our read and our upload is noticed (by the file's version) and merged, up to three times.
import { parseBackup } from '../backup/file';
import type { RemoteFile, SyncPlan } from './plan';
import type { DriveClient } from './drive';

/** How many times a run reads again after finding another phone wrote in the middle of it. */
export const MAX_TRIES = 3;

export interface RunDeps {
  drive: Pick<DriveClient, 'find' | 'read' | 'version' | 'create' | 'update'>;
  store: { syncWith(file: RemoteFile | null, options: { deviceId: string; lastSyncedAt: string | null }): Promise<SyncPlan> };
  deviceId: () => string;
  /** The current instant, ISO 8601. */
  now: () => string;
  lastSyncedAt: () => string | null;
}

export type RunResult =
  | {
      kind: 'synced';
      /** When the pull that this result rests on began: the next run's "unchanged since the last sync" is measured from here. */
      at: string;
      pushed: boolean;
      restored: boolean;
      /** Supplies whose quantity both phones changed: the Shed offers a check. */
      stockChecks: string[];
    }
  /** The Drive holds another Garden. Nothing was changed; the owner chooses. */
  | { kind: 'different-garden'; fileId: string; text: string; file: RemoteFile }
  /** The file is not one of ours (or is damaged). It is never written over. */
  | { kind: 'unreadable'; message: string }
  /** The file was written by a newer version of the app. */
  | { kind: 'update-required' }
  /** Another phone kept writing in the middle of every try. Nothing was lost; the next run goes on. */
  | { kind: 'busy' };

export async function runSync(deps: RunDeps): Promise<RunResult> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const at = deps.now();
    const ref = await deps.drive.find();
    let file: RemoteFile | null = null;
    let text = '';
    if (ref) {
      text = await deps.drive.read(ref.id);
      const parsed = parseBackup(text);
      if (!parsed.ok) return parsed.reason === 'update-required' ? { kind: 'update-required' } : { kind: 'unreadable', message: parsed.message };
      file = { header: parsed.header, snapshot: parsed.snapshot };
    }

    const plan = await deps.store.syncWith(file, { deviceId: deps.deviceId(), lastSyncedAt: deps.lastSyncedAt() });
    const done = (extra: Partial<Extract<RunResult, { kind: 'synced' }>> = {}): RunResult => ({ kind: 'synced', at, pushed: false, restored: false, stockChecks: [], ...extra });

    switch (plan.kind) {
      case 'nothing':
        return done();
      case 'restore':
        return done({ restored: true });
      case 'different-garden':
        return { kind: 'different-garden', fileId: ref!.id, text, file: file! };
      case 'first-push':
        // Another phone may have made the file since we looked: two files would split the Garden in two.
        if (await deps.drive.find()) continue;
        await deps.drive.create(plan.push);
        return done({ pushed: true });
      case 'merged':
        if (plan.push === null) return done({ stockChecks: plan.stockChecks });
        // The merge is already written here, and merging again is harmless, so a write made since our read just means another go.
        if ((await deps.drive.version(ref!.id)) !== ref!.version) continue;
        await deps.drive.update(ref!.id, plan.push);
        return done({ pushed: true, stockChecks: plan.stockChecks });
    }
  }
  return { kind: 'busy' };
}
