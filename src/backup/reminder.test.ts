import { describe, it, expect } from 'vitest';
import {
  afterDismiss,
  afterExport,
  afterImport,
  afterUserChange,
  bannerMessage,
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
    const backedUp = afterExport(dirty, day(3));

    expect(backedUp).toMatchObject({ dirtySince: null, lastBackupAt: day(3) });
    expect(afterUserChange(backedUp, day(5)).dirtySince).toBe(day(5));
  });

  it('leaves the last backup where it was when something changes afterwards', () => {
    const changed = afterUserChange(afterExport(INITIAL, day(1)), day(2));

    expect(changed).toMatchObject({ dirtySince: day(2), lastBackupAt: day(1) });
  });
});

describe('the backup banner', () => {
  const dirtyOn = (n: number): BackupState => afterUserChange(INITIAL, day(n));

  it('stays away when nothing has changed since the last backup', () => {
    expect(showBanner(INITIAL, day(30))).toBe(false);
    expect(showBanner(afterExport(dirtyOn(1), day(2)), day(30))).toBe(false);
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

    expect(showBanner(afterExport(dismissed, day(10)), day(30))).toBe(false);
  });
});

describe('the banner wording', () => {
  it('adds a warning when the device can clear app data', () => {
    expect(bannerMessage(true)).toBe("Changes from the last 7+ days aren't backed up.");
    expect(bannerMessage(null)).toBe("Changes from the last 7+ days aren't backed up.");
    expect(bannerMessage(false)).toBe(
      "Changes from the last 7+ days aren't backed up. This device can clear app data.",
    );
  });
});

describe('reading saved state', () => {
  it('falls back to nothing recorded when the saved text is missing or damaged', () => {
    expect(readState(null)).toEqual(INITIAL);
    expect(readState('{oops')).toEqual(INITIAL);
    expect(readState('{"dirtySince":7}')).toEqual(INITIAL);
  });

  it('reads back what was saved', () => {
    const state = afterExport(afterUserChange(INITIAL, day(1)), day(2));

    expect(readState(JSON.stringify(state))).toEqual(state);
  });
});

describe('after an Import', () => {
  const exportedAt = '2026-03-01T00:00:00.000Z';
  const now = '2026-03-05T00:00:00.000Z';

  it('takes the file as the last backup when the device now holds just what it does', () => {
    const state = { ...INITIAL, dirtySince: now };
    expect(afterImport(state, { exportedAt, mode: 'replace', now })).toMatchObject({
      lastBackupAt: exportedAt,
      dirtySince: null,
    });
  });

  it('stays unbacked after a merge, keeping any later backup date', () => {
    const later = '2026-03-02T00:00:00.000Z';
    expect(afterImport(INITIAL, { exportedAt, mode: 'merge', now })).toMatchObject({
      lastBackupAt: exportedAt,
      dirtySince: now,
    });
    const state = { ...INITIAL, lastBackupAt: later };
    expect(afterImport(state, { exportedAt, mode: 'merge', now }).lastBackupAt).toBe(later);
  });
});
