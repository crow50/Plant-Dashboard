import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StoreContext } from '../db/react';
import { openGardenStore, type GardenStore } from '../db/store';
import BackupSection from './BackupSection';
import { afterUserChange, INITIAL } from './reminder';
import { backupState, updateBackupState } from './state';

// Issue #137: a download that started may have saved nothing, so only the owner's yes records it.

let databases = 0;
let store: GardenStore;

beforeEach(async () => {
  store = await openGardenStore({ name: `test-confirm-${++databases}` });
  await store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
  URL.createObjectURL = vi.fn(() => 'blob:backup');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  updateBackupState(state => afterUserChange(state, '2026-01-01T00:00:00.000Z'));
  render(
    <StoreContext.Provider value={store}>
      <BackupSection />
    </StoreContext.Provider>,
  );
});

afterEach(() => {
  cleanup();
  store.close();
  localStorage.clear();
  updateBackupState(() => INITIAL);
  vi.restoreAllMocks();
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function exportAndAsk() {
  click('Export');
  await screen.findByText(/Check your Downloads for plant-dashboard-\d{4}-\d\d-\d\d\.json/);
}

describe('confirming that an Export was saved', () => {
  it('records nothing until the owner answers', async () => {
    await exportAndAsk();
    expect(backupState.get().lastBackupAt).toBeNull();
    expect(backupState.get().dirtySince).toBe('2026-01-01T00:00:00.000Z');
  });

  it('records the backup on yes', async () => {
    await exportAndAsk();
    click("Yes, it's there");
    expect(backupState.get().lastBackupAt).not.toBeNull();
    expect(backupState.get().dirtySince).toBeNull();
    expect(screen.queryByText(/Check your Downloads/)).toBeNull();
  });

  it('records nothing on no, and says so', async () => {
    await exportAndAsk();
    click('No');
    expect(backupState.get().lastBackupAt).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Not recorded as a backup');
  });

  it('keeps a change made before the answer unbacked', async () => {
    await exportAndAsk();
    await act(() => store.createArea({ name: 'Bed', kind: 'bed', sheltered: false, heated: false }));
    click("Yes, it's there");
    const { lastBackupAt, dirtySince } = backupState.get();
    expect(lastBackupAt).not.toBeNull();
    expect(dirtySince).toBe(lastBackupAt);
  });
});
