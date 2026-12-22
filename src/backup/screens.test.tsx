import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { bed, gardenSnapshot } from '../db/fixtures';
import { StoreContext } from '../db/react';
import { openGardenStore, type GardenStore } from '../db/store';
import BackupBanner from './BackupBanner';
import BackupSection from './BackupSection';
import { buildBackup } from './file';
import ImportBackup from './ImportBackup';
import ImportNotice from './ImportNotice';
import { afterUserChange, INITIAL } from './reminder';
import { backupState, importResult, updateBackupState } from './state';

// The service worker's registration module only exists inside a build.
vi.mock('../pwa/update', () => ({
  updateReady: { useValue: () => false },
  reloadIntoNewest: async () => {},
}));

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
  importResult.set(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const show = (ui: React.ReactNode) =>
  render(<StoreContext.Provider value={store}>{ui}</StoreContext.Provider>);

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const picker = () => screen.getByLabelText('Import a backup') as HTMLInputElement;

const pickFile = (file: File) => {
  Object.defineProperty(picker(), 'files', { value: [file], configurable: true });
  fireEvent.change(picker());
};

const fileOf = (text: string) => new File([text], 'backup.json', { type: 'application/json' });

const pick = (text: string) => pickFile(fileOf(text));

/** A file whose reading the test finishes, or fails, when it chooses. */
function slowFile() {
  let finish!: (text: string) => void;
  let fail!: (error: Error) => void;
  const file = fileOf('');
  file.text = () => new Promise<string>((resolve, reject) => ([finish, fail] = [resolve, reject]));
  return { file, finish: (text: string) => finish(text), fail: (error: Error) => fail(error) };
}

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
    show(
      <>
        <ImportBackup />
        <ImportNotice />
      </>,
    );

    pick(backupFile());
    await screen.findByTestId('import-preview');
    expect(names()).toEqual([]);
    click('Restore');

    expect(await screen.findByText('Imported 2 records')).toBeTruthy();
    expect(names()).toEqual(['Back Forty']);
    // The restored file is this device's backup (issue #122).
    expect(backupState.get()).toMatchObject({ lastBackupAt: expect.any(String), dirtySince: null });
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

describe('the preview', () => {
  const counted = () =>
    [...screen.getByTestId('import-preview').querySelectorAll('li')].map(li => li.textContent);

  it('counts one record in the singular and more in the plural', async () => {
    show(<ImportBackup />);
    const two = { ...gardenSnapshot, area: [bed, { ...bed, id: 'area-2' }] };

    pick(backupFile());
    await screen.findByTestId('import-preview');
    expect(counted()).toEqual(['1 Garden', '1 Area']);

    pick(buildBackup(two, { exportedAt: new Date().toISOString(), deviceId: 'device-1' }));
    await waitFor(() => expect(counted()).toEqual(['1 Garden', '2 Areas']));
  });
});

describe('reading the picked file', () => {
  const preview = () => screen.queryByTestId('import-preview');

  it('says so when the file cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    show(<ImportBackup />);
    const slow = slowFile();
    pickFile(slow.file);

    await act(async () => slow.fail(new Error('NotReadableError')));

    expect(screen.getByRole('alert').textContent).toContain("Couldn't read that file");
    expect(preview()).toBeNull();
  });

  it('clears the picker, so the same file can be picked again', () => {
    show(<ImportBackup />);
    const cleared = vi.spyOn(picker(), 'value', 'set');

    pick('{}');

    expect(cleared).toHaveBeenCalledWith('');
  });

  it('shows the last file picked, however long an earlier one takes', async () => {
    show(<ImportBackup />);
    const slow = slowFile();
    pickFile(slow.file);
    pick(backupFile());
    await screen.findByTestId('import-preview');

    await act(async () => slow.finish('{"plants":[]}'));

    expect(preview()).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('takes the old preview away while a new file is read', async () => {
    show(<ImportBackup />);
    pick(backupFile());
    await screen.findByTestId('import-preview');

    pickFile(slowFile().file);

    expect(preview()).toBeNull();
  });
});

describe('restoring onto an empty device', () => {
  it('still reports the count once the app has moved past the setup screen', async () => {
    show(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    pick(backupFile());
    await screen.findByTestId('import-preview');

    click('Restore');

    expect(await screen.findByText('Imported 2 records')).toBeTruthy();
    expect(screen.queryByText('Set up your Garden')).toBeNull();
    click('OK');
    expect(screen.queryByText('Imported 2 records')).toBeNull();
  });
});

describe('protecting what was restored', () => {
  const persist = vi.fn(async () => true);

  beforeEach(() => {
    persist.mockClear();
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persist, persisted: async () => true },
    });
  });

  afterEach(() => void Reflect.deleteProperty(navigator, 'storage'));

  it('asks the browser to keep the data after a restore, as creating a Garden does', async () => {
    show(<ImportBackup />);
    pick(backupFile());
    await screen.findByTestId('import-preview');
    expect(persist).not.toHaveBeenCalled();

    click('Restore');

    await waitFor(() => expect(persist).toHaveBeenCalled());
  });
});

describe('when a download cannot be made', () => {
  beforeEach(async () => {
    await store.createGarden(backForty);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => {
      throw new Error('blocked');
    });
  });

  const alert = async () => (await screen.findByRole('alert')).textContent;

  it('says so before anything is replaced', async () => {
    show(<ImportBackup />);
    pick(backupFile());
    await screen.findByTestId('import-preview');

    click('Download current data first');

    expect(await alert()).toContain("Couldn't make the download");
  });

  it('says so on Export, without recording a backup', async () => {
    show(<BackupSection />);

    click('Export');

    expect(await alert()).toContain("Couldn't make the download");
    expect(backupState.get().lastBackupAt).toBeNull();
  });

  it('says so on the Today banner', async () => {
    updateBackupState(state => afterUserChange(state, '2026-01-01T00:00:00.000Z'));
    show(<BackupBanner />);

    click('Export');

    expect(await alert()).toContain("Couldn't make the download");
  });
});

describe('the Backup section', () => {
  it('records an Export as the last backup', async () => {
    await store.createGarden(backForty);
    show(<BackupSection />);
    expect(screen.getByText('Last backed up: never')).toBeTruthy();

    click('Export');
    fireEvent.click(await screen.findByRole('button', { name: "Yes, it's there" }));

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

describe('a Garden never backed up', () => {
  it('is warned about once it holds something, until dismissed or exported', async () => {
    await store.createGarden(backForty);
    show(<BackupBanner />);
    expect(screen.queryByRole('status')).toBeNull();

    await act(() => store.createArea({ name: 'Bed', kind: 'bed', sheltered: false, heated: false }));
    expect(screen.getByRole('status').textContent).toContain('Not backed up yet');

    click('Export');
    fireEvent.click(await screen.findByRole('button', { name: "Yes, it's there" }));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('says in Settings what could be lost', () => {
    show(<BackupSection />);
    expect(screen.getByText(/only on this device/)).toBeTruthy();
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
