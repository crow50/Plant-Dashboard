import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LeftoverData from '../components/LeftoverData';
import { bed, gardenSnapshot } from '../db/fixtures';
import { StoreContext } from '../db/react';
import { openGardenStore } from '../db/store';
import { buildBackup, parseBackup } from './file';
import ImportBackup from './ImportBackup';

const meta = { exportedAt: '2026-12-22T00:00:00.000Z', deviceId: 'device-1' };
const [garden] = gardenSnapshot.garden;
const noGarden = { ...gardenSnapshot, garden: [] };
const deletedGarden = { ...gardenSnapshot, garden: [{ ...garden, deletedAt: meta.exportedAt }] };

describe('leftover data with no Garden', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each([
    ['no Garden record', noGarden],
    ['a deleted Garden record', deletedGarden],
  ])('can be saved and restored, with %s', (_, snapshot) => {
    const parsed = parseBackup(buildBackup(snapshot, meta));

    expect(parsed).toMatchObject({ ok: true, snapshot: { area: [{ id: bed.id }] } });
    if (parsed.ok) {
      expect(parsed.snapshot.garden).toMatchObject([{ name: 'My Garden', hardinessZone: '' }]);
      expect(parsed.snapshot.garden[0].deletedAt).toBeUndefined();
    }
  });

  it('is offered a copy that downloads, and is described as it is', async () => {
    const store = await openGardenStore({ name: 'test-leftover' });
    await store.importSnapshot(noGarden, 'replace');
    URL.createObjectURL = vi.fn(() => 'blob:backup');
    URL.revokeObjectURL = vi.fn();
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(
      <StoreContext.Provider value={store}>
        <LeftoverData />
        <ImportBackup />
      </StoreContext.Provider>,
    );
    expect(screen.getByText(/no Garden to show it in/)).toBeTruthy();

    const picker = screen.getByLabelText('Import a backup');
    const file = new File([buildBackup(gardenSnapshot, meta)], 'backup.json');
    Object.defineProperty(picker, 'files', { value: [file] });
    fireEvent.change(picker);
    await screen.findByText(/holds data with no Garden/);
    fireEvent.click(screen.getByRole('button', { name: 'Download current data first' }));

    await vi.waitFor(() => expect(download).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
    store.close();
  });
});
