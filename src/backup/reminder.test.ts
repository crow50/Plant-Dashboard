import { describe, it, expect } from 'vitest';
import {
  afterBackup,
  afterDismiss,
  afterImport,
  afterUserChange,
  bannerText,
  INITIAL,
  readState,
  showBanner,
  type BackupState,
} from './reminder';

const day = (n: number, hour = 9) => `2026-03-${String(n).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00.000Z`;

describe('when changes first go unbacked', () => {
  it('records the first change after a backup, and keeps it through later ones', () => {
    const first = afterUserChange(INITIAL, day(1));
    const second = afterUserChange(first, day(4));

    expect(first.dirtySince).toBe(day(1));
    expect(second.dirtySince).toBe(day(1));
  });

  it('starts over from the next change after a backup', () => {
    const dirty = afterUserChange(INITIAL, day(1));
    const backedUp = afterBackup(dirty, day(3), 'export');

    expect(backedUp).toMatchObject({ dirtySince: null, lastBackupAt: day(3), lastExportedAt: day(3) });
    expect(afterUserChange(backedUp, day(5)).dirtySince).toBe(day(5));
  });

  it('counts a Drive sync as a backup but not as an export', () => {
    const synced = afterBackup(INITIAL, day(3), 'sync');

    expect(synced).toMatchObject({ lastBackupAt: day(3), lastExportedAt: null });
  });

  it('marks an import as unbacked without counting it as a backup', () => {
    const backedUp = afterBackup(INITIAL, day(1), 'export');

    const imported = afterImport(backedUp, day(2));

    expect(imported).toMatchObject({ dirtySince: day(2), lastBackupAt: day(1) });
  });
});

describe('the backup banner', () => {
  const dirtyOn = (n: number): BackupState => afterUserChange(INITIAL, day(n));

  it('stays away when nothing has changed since the last backup', () => {
    expect(showBanner(INITIAL, day(30))).toBe(false);
    expect(showBanner(afterBackup(dirtyOn(1), day(2), 'export'), day(30))).toBe(false);
  });

  it('appears once the oldest unbacked change is 7 days old, not before', () => {
    expect(showBanner(dirtyOn(1), day(8, 8))).toBe(false);
    expect(showBanner(dirtyOn(1), day(8, 9))).toBe(true);
    expect(showBanner(dirtyOn(1), day(20))).toBe(true);
  });

  it('is hidden for 7 days by dismissing, then returns while still unbacked', () => {
    const dismissed = afterDismiss(dirtyOn(1), day(9));

    expect(showBanner(dismissed, day(9, 10))).toBe(false);
    expect(showBanner(dismissed, day(16, 8))).toBe(false);
    expect(showBanner(dismissed, day(16, 9))).toBe(true);
  });

  it('goes away on a backup even while dismissed', () => {
    const dismissed = afterDismiss(dirtyOn(1), day(9));

    expect(showBanner(afterBackup(dismissed, day(10), 'sync'), day(30))).toBe(false);
  });
});

describe('the banner wording', () => {
  it('points to Sync now when Drive is connected, otherwise to Export', () => {
    expect(bannerText({ driveConnected: true, storageProtected: true })).toEqual({
      message: "Changes from the last 7+ days aren't backed up.",
      action: 'sync',
      actionLabel: 'Sync now',
    });
    expect(bannerText({ driveConnected: false, storageProtected: true })).toMatchObject({
      action: 'export',
      actionLabel: 'Export',
    });
  });

  it('adds a warning when the device can clear app data', () => {
    expect(bannerText({ driveConnected: false, storageProtected: false }).message).toBe(
      "Changes from the last 7+ days aren't backed up. This device can clear app data.",
    );
    expect(bannerText({ driveConnected: false, storageProtected: null }).message).not.toContain('clear');
  });
});

describe('reading saved state', () => {
  it('falls back to nothing recorded when the saved text is missing or damaged', () => {
    expect(readState(null)).toEqual(INITIAL);
    expect(readState('{oops')).toEqual(INITIAL);
    expect(readState('{"dirtySince":7}')).toEqual(INITIAL);
  });

  it('reads back what was saved', () => {
    const state = afterBackup(afterUserChange(INITIAL, day(1)), day(2), 'export');

    expect(readState(JSON.stringify(state))).toEqual(state);
  });
});
