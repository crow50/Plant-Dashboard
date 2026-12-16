// When to nag about an unbacked-up Garden (issue #54). Device-local, never synced. Every function
// takes the current instant (ISO 8601) so none reads a clock.

export interface BackupState {
  /** The later of the last successful Drive sync and the last Export. */
  lastBackupAt: string | null;
  /** The first change after `lastBackupAt`, or null when nothing is unbacked. */
  dirtySince: string | null;
  /** The banner stays hidden until then. */
  dismissedUntil: string | null;
  /** The last Export, which a sync does not touch. */
  lastExportedAt: string | null;
}

export const INITIAL: BackupState = {
  lastBackupAt: null,
  dirtySince: null,
  dismissedUntil: null,
  lastExportedAt: null,
};

const REMIND_AFTER_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
const plusDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString();

/** The owner changed something. Changes merged from Drive never come through here. */
export const afterUserChange = (state: BackupState, now: string): BackupState => ({
  ...state,
  dirtySince: state.dirtySince ?? now,
});

export const afterBackup = (state: BackupState, now: string, via: 'export' | 'sync'): BackupState => ({
  ...state,
  lastBackupAt: now,
  dirtySince: null,
  lastExportedAt: via === 'export' ? now : state.lastExportedAt,
});

/** A confirmed Import changed this device but is not itself a backup. */
export const afterImport = afterUserChange;

export const afterDismiss = (state: BackupState, now: string): BackupState => ({
  ...state,
  dismissedUntil: plusDays(now, REMIND_AFTER_DAYS),
});

export function showBanner(state: BackupState, now: string) {
  if (!state.dirtySince) return false;
  if (Date.parse(now) < Date.parse(plusDays(state.dirtySince, REMIND_AFTER_DAYS))) return false;
  return !state.dismissedUntil || Date.parse(now) >= Date.parse(state.dismissedUntil);
}

export function bannerText({
  driveConnected,
  storageProtected,
}: {
  driveConnected: boolean;
  /** Null until the browser has said. */
  storageProtected: boolean | null;
}) {
  const base = `Changes from the last ${REMIND_AFTER_DAYS}+ days aren't backed up.`;
  return {
    message: storageProtected === false ? `${base} This device can clear app data.` : base,
    action: driveConnected ? ('sync' as const) : ('export' as const),
    actionLabel: driveConnected ? 'Sync now' : 'Export',
  };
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
