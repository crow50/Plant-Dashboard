import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gardenSnapshot } from '../db/fixtures';
import { StoreContext } from '../db/react';
import { openGardenStore, type GardenStore } from '../db/store';
import BackupBanner from './BackupBanner';
import BackupSection from './BackupSection';
import { buildBackup } from './file';
import ImportBackup from './ImportBackup';
import { afterUserChange, INITIAL } from './reminder';
import { backupState, updateBackupState } from './state';

const backForty = { name: 'Back Forty', hardinessZone: '9b' };
let databases = 0;
let store: GardenStore;

beforeEach(async () => {
  store = await openGardenStore({ name: `test-screens-${++databases}` });
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => 'blob:backup');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  store.close();
  localStorage.clear();
  updateBackupState(() => INITIAL);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const show = (ui: React.ReactNode) =>
  render(<StoreContext.Provider value={store}>{ui}</StoreContext.Provider>);

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const pick = (text: string) =>
  fireEvent.change(screen.getByLabelText('Import a backup'), {
    target: { files: [new File([text], 'backup.json', { type: 'application/json' })] },
  });

/** A backup of another device's Garden, written at the given instant. */
const backupFile = (exportedAt = new Date().toISOString()) =>
  buildBackup(gardenSnapshot, { exportedAt, deviceId: 'device-1' });

const names = () => store.getSnapshot('garden').map(garden => garden.name);

describe('importing', () => {
  it('says why a file is rejected and offers nothing to confirm', async () => {
    show(<ImportBackup />);

    pick('{"plants":[]}');

    expect((await screen.findByRole('alert')).textContent).toContain('old version');
    expect(screen.queryByTestId('import-preview')).toBeNull();
  });

  it('writes only after the preview is confirmed, then reports the count', async () => {
    show(<ImportBackup />);

    pick(backupFile());
    await screen.findByTestId('import-preview');
    expect(names()).toEqual([]);
    click('Restore');

    expect((await screen.findByRole('status')).textContent).toBe('Imported 2 records');
    expect(names()).toEqual(['Back Forty']);
    expect(backupState.get()).toMatchObject({ lastBackupAt: null, dirtySince: expect.any(String) });
  });

  it('asks again when the device gained a Garden after the preview', async () => {
    show(<ImportBackup />);
    pick(backupFile());
    await screen.findByRole('button', { name: 'Restore' });
    await act(() => store.createGarden({ name: 'Made meanwhile', hardinessZone: '5a' }));

    click('Restore');

    expect((await screen.findByRole('alert')).textContent).toContain('changed since this preview');
    expect(names()).toEqual(['Made meanwhile']);
    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();
  });

  it('stops offering Merge when the file passes 90 days old while the preview is open', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-06-01T12:00:00.000Z');
    await store.importSnapshot(gardenSnapshot, 'replace');
    show(<ImportBackup />);
    pick(backupFile('2026-03-03T12:00:01.000Z'));
    await screen.findByRole('button', { name: 'Merge' });

    vi.setSystemTime('2026-06-01T12:00:02.000Z');
    click('Merge');

    expect((await screen.findByRole('alert')).textContent).toContain('changed since this preview');
    expect(screen.queryByRole('button', { name: 'Merge' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();
  });
});

describe('the Backup section', () => {
  it('records an Export as the last backup', async () => {
    await store.createGarden(backForty);
    show(<BackupSection />);
    expect(screen.getByText('Last backed up: never')).toBeTruthy();

    click('Export');

    await waitFor(() => expect(screen.queryByText('Last backed up: never')).toBeNull());
    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('erases only after a second confirmation', async () => {
    await store.createGarden(backForty);
    show(<BackupSection />);

    click("Erase this device's data");
    expect(names()).toEqual(['Back Forty']);
    click('Erase everything');

    await waitFor(() => expect(names()).toEqual([]));
  });
});

describe('the Today banner', () => {
  const start = '2026-03-01T09:00:00.000Z';
  const banner = () => screen.queryByRole('status');

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime('2026-03-08T08:59:30.000Z');
    updateBackupState(state => afterUserChange(state, start));
  });

  it('appears on an open screen once the change turns 7 days old', () => {
    show(<BackupBanner />);
    expect(banner()).toBeNull();

    act(() => void vi.advanceTimersByTime(60_000));

    expect(banner()?.textContent).toContain("aren't backed up");
  });

  it('appears when the app comes back to the foreground', () => {
    show(<BackupBanner />);

    vi.setSystemTime('2026-03-09T09:00:00.000Z');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));

    expect(banner()).not.toBeNull();
  });

  it('goes away when dismissed', () => {
    vi.setSystemTime('2026-03-09T09:00:00.000Z');
    show(<BackupBanner />);

    click('Dismiss');

    expect(banner()).toBeNull();
  });
});
