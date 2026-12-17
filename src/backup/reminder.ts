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

/**
 * The owner changed something, a confirmed Import included: unbacked from now, though not itself a
 * backup. Changes merged from Drive never come through here.
 */
export const afterUserChange = (state: BackupState, now: string): BackupState => ({
  ...state,
  dirtySince: state.dirtySince ?? now,
});

export const afterExport = (state: BackupState, now: string): BackupState => ({
  ...state,
  lastBackupAt: now,
  dirtySince: null,
});

export const afterDismiss = (state: BackupState, now: string): BackupState => ({
  ...state,
  dismissedUntil: plusDays(now, REMIND_AFTER_DAYS),
});

export function showBanner(state: BackupState, now: string) {
  if (!state.dirtySince) return false;
  if (Date.parse(now) < Date.parse(plusDays(state.dirtySince, REMIND_AFTER_DAYS))) return false;
  return !state.dismissedUntil || Date.parse(now) >= Date.parse(state.dismissedUntil);
}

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
