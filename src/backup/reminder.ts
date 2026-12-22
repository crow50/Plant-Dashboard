// When to nag about an unbacked-up Garden (issue #54). Device-local, never synced. Every function
// takes the current instant (ISO 8601) so none reads a clock.

export interface BackupState {
  /** The last Export. */
  lastBackupAt: string | null;
  /** The first change after `lastBackupAt`, or null when nothing is unbacked. */
  dirtySince: string | null;
  /** The banner stays hidden until then. */
  dismissedUntil: string | null;
}

export const INITIAL: BackupState = {
  lastBackupAt: null,
  dirtySince: null,
  dismissedUntil: null,
};

const REMIND_AFTER_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
const plusDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString();

/** Why a Garden that was never exported matters (issue #122). */
export const ONLY_COPY =
  'Your Garden is only on this device: removing the app or clearing its site data can delete it.';

/**
 * The owner changed something: unbacked from now. Changes merged from Drive never come through here.
 */
export const afterUserChange = (state: BackupState, now: string): BackupState => ({
  ...state,
  dirtySince: state.dirtySince ?? now,
});

export const afterExport = (
  state: BackupState,
  exportedAt: string,
  changedSince = false,
): BackupState => ({
  ...state,
  lastBackupAt: exportedAt,
  // The owner is asked about the file later, and may have changed something in between.
  dirtySince: changedSince ? exportedAt : null,
});

/**
 * A confirmed Import: the picked file is a backup made at `exportedAt`. After a replace or restore
 * the device holds just what it does. A merge may keep records the file lacks, so stays unbacked.
 */
export const afterImport = (
  state: BackupState,
  { exportedAt, mode, now }: { exportedAt: string; mode: 'merge' | 'replace'; now: string },
): BackupState =>
  mode === 'replace'
    ? { ...state, lastBackupAt: exportedAt, dirtySince: null }
    : {
        ...afterUserChange(state, now),
        lastBackupAt:
          state.lastBackupAt && Date.parse(state.lastBackupAt) > Date.parse(exportedAt)
            ? state.lastBackupAt
            : exportedAt,
      };

export const afterDismiss = (state: BackupState, now: string): BackupState => ({
  ...state,
  dismissedUntil: plusDays(now, REMIND_AFTER_DAYS),
});

const dismissed = (state: BackupState, now: string) =>
  state.dismissedUntil !== null && Date.parse(now) < Date.parse(state.dismissedUntil);

export function showBanner(state: BackupState, now: string) {
  if (!state.dirtySince) return false;
  if (Date.parse(now) < Date.parse(plusDays(state.dirtySince, REMIND_AFTER_DAYS))) return false;
  return !dismissed(state, now);
}

/** A Garden with something in it and no backup at all is warned about without waiting. */
export const showNeverBackedUp = (state: BackupState, hasData: boolean, now: string) =>
  hasData && !state.lastBackupAt && !dismissed(state, now);

/** `storageProtected` is null until the browser has said. */
export function bannerMessage(storageProtected: boolean | null) {
  const base = `Changes from the last ${REMIND_AFTER_DAYS}+ days aren't backed up.`;
  return storageProtected === false ? `${base} This device can clear app data.` : base;
}

const isTimestamp = (value: unknown): value is string | null =>
  value === null || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));

export function readState(saved: string | null): BackupState {
  if (!saved) return INITIAL;
  try {
    const value = JSON.parse(saved) as Record<keyof BackupState, unknown>;
    const fields = Object.keys(INITIAL) as (keyof BackupState)[];
    return fields.every(field => isTimestamp(value[field])) ? (value as unknown as BackupState) : INITIAL;
  } catch {
    return INITIAL;
  }
}
