import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { gardenSnapshot } from '../db/fixtures';
import { StoreContext } from '../db/react';
import { openGardenStore, type GardenStore } from '../db/store';

// The service worker's registration module only exists inside a build.
vi.mock('../pwa/update', () => ({
  updateReady: { useValue: () => false },
  reloading: { useValue: () => 'idle' },
  reloadIntoNewest: async () => {},
}));

let store: GardenStore;
let databases = 0;

async function firstLaunch(prepare?: (store: GardenStore) => Promise<unknown>) {
  store = await openGardenStore({ name: `test-setup-${++databases}` });
  await prepare?.(store);
  render(
    <StoreContext.Provider value={store}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </StoreContext.Provider>,
  );
}

describe('the setup screen', () => {
  afterEach(() => {
    cleanup();
    store.close();
    localStorage.clear();
  });

  it('offers a new Garden first, then a restore', async () => {
    await firstLaunch();

    const headings = screen.getAllByRole('heading').map(h => h.textContent);
    expect(headings).toEqual(['Set up your Garden', 'I already have a Garden']);
    expect(screen.getByText('Plant Dashboard')).toBeTruthy();
    expect(screen.getByLabelText('Restore from a backup file')).toBeTruthy();
  });

  it('makes the Garden and the starter Areas left ticked', async () => {
    await firstLaunch();
    fireEvent.change(screen.getByLabelText('Hardiness Zone'), { target: { value: '9b' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'A few pots or a windowsill' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Patio pots/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Garden' }));

    await vi.waitFor(() => expect(store.getSnapshot('garden')).toHaveLength(1));
    expect(store.getSnapshot('area')).toMatchObject([
      { name: 'Kitchen windowsill', kind: 'indoorShelf', permacultureZone: 0, sheltered: true },
    ]);
  });

  it('keeps the size and the unticked Areas through Back and Next', async () => {
    await firstLaunch();
    fireEvent.change(screen.getByLabelText('Hardiness Zone'), { target: { value: '9b' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'A few pots or a windowsill' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Patio pots/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create Garden' }));

    await vi.waitFor(() => expect(store.getSnapshot('garden')).toHaveLength(1));
    expect(store.getSnapshot('area')).toMatchObject([{ name: 'Kitchen windowsill' }]);
  });

  it('explains records left without a Garden, and a new Garden takes them in', async () => {
    const [garden] = gardenSnapshot.garden;
    const deletedAt = '2026-12-01T00:00:00.000Z';
    await firstLaunch(s =>
      s.importSnapshot({ ...gardenSnapshot, garden: [{ ...garden, deletedAt }] }, 'replace'),
    );
    expect(screen.getByText(/This device still holds 1 Area,/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Hardiness Zone'), { target: { value: '9b' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Garden' }));

    await vi.waitFor(() => expect(store.getSnapshot('garden')).toHaveLength(1));
    expect(store.getSnapshot('area')).toHaveLength(1);
    // The deleted Garden goes, or an export would hold two and could not be imported.
    expect((await store.readSnapshot()).garden).toHaveLength(1);
  });
});
