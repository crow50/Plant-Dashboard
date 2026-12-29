import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StoreContext } from '../db/react';
import type { GardenStore } from '../db/store';

const calls: string[] = [];
vi.mock('./auth', async () => {
  class SyncNotSetUp extends Error {}
  return {
    SyncNotSetUp,
    beginSignIn: vi.fn(async () => {
      calls.push('signIn');
      if (calls.includes('not-set-up')) throw new SyncNotSetUp();
    }),
    disconnect: vi.fn(async () => (calls.push('disconnect'), { revoked: !calls.includes('cannot-revoke') })),
  };
});
vi.mock('./service', async () => {
  const { signal } = await import('../pwa/signal');
  return {
    syncing: signal(false),
    gardenChoice: signal(null),
    syncNow: vi.fn(async () => void calls.push('syncNow')),
    takeDriveGarden: vi.fn(async () => void calls.push('takeDriveGarden')),
    keepThisGarden: vi.fn(async () => void calls.push('keepThisGarden')),
  };
});
vi.mock('../backup/useExport', () => ({ useExport: () => ({ start: () => calls.push('export'), failure: null }) }));

import { gardenChoice, syncing } from './service';
import SyncSection from './SyncSection';
import { INITIAL, syncState, updateSyncState } from './state';

const store = {} as GardenStore;
const show = () =>
  render(
    <MemoryRouter>
      <StoreContext.Provider value={store}>
        <SyncSection />
      </StoreContext.Provider>
    </MemoryRouter>,
  );
const connect = (over = {}) => act(() => void updateSyncState(() => ({ ...INITIAL, clientId: 'c', refreshToken: 'r', lastSyncedAt: '2026-12-27T10:00:00.000Z', lastResult: { at: '2026-12-27T10:00:00.000Z', outcome: 'ok' }, ...over })));

beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
  act(() => {
    syncState.set(INITIAL);
    syncing.set(false);
    gardenChoice.set(null);
  });
});
afterEach(cleanup);

describe('when not signed in', () => {
  it('says what it does and does not do, and offers to sign in', () => {
    show();
    expect(screen.getByText(/hidden file that only this app can see/)).toBeTruthy();
    expect(screen.getByText('Syncing happens while the app is open.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(calls).toContain('signIn');
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
  });

  it('says plainly when the site has no sync set up yet', async () => {
    calls.push('not-set-up');
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect((await screen.findByRole('alert')).textContent).toContain("isn't set up on this site yet");
  });
});

describe('when signed in', () => {
  it('shows when it last synced, and syncs on request', () => {
    connect();
    show();
    expect(screen.getByText(/Last synced/).textContent).toMatch(/Dec 27, 2026/);
    fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    expect(calls).toContain('syncNow');
  });

  it('says it is working, and does not offer a second tap', () => {
    connect();
    show();
    act(() => syncing.set(true));
    const button = screen.getByRole('button', { name: 'Syncing…' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('says what the last run found when it was not good', () => {
    connect({ lastResult: { at: 'x', outcome: 'failed', message: "Couldn't reach Google just now. It will try again." } });
    show();
    expect(screen.getByRole('status').textContent).toContain("Couldn't reach Google");
  });

  it('offers to sign in again, instead of Sync now, when Google access has gone', () => {
    connect({ lastResult: { at: 'x', outcome: 'needs-sign-in', message: 'Sign in to Google again to carry on syncing.' } });
    show();
    expect(screen.getByRole('button', { name: 'Sign in again' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
  });

  it('asks before disconnecting, and says what stays', () => {
    connect();
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(screen.getByText(/stays on this phone and in your Drive/)).toBeTruthy();
    expect(calls).not.toContain('disconnect');
    fireEvent.click(screen.getAllByRole('button', { name: 'Disconnect' })[0]);
    expect(calls).toContain('disconnect');
  });

  it('says so when Google could not be told, and where to remove the access by hand', async () => {
    connect();
    calls.push('cannot-revoke');
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Disconnect' })[0]);
    await act(async () => {
      updateSyncState(() => INITIAL);
    });
    expect(await screen.findByText(/myaccount.google.com\/permissions/)).toBeTruthy();
  });
});

describe('when the Drive holds another Garden', () => {
  it('offers both ways, each with a copy of the other side first, and asks again before replacing', async () => {
    connect({ lastResult: { at: 'x', outcome: 'different-garden', message: "Your Drive holds a different Garden from this phone's." } });
    act(() => gardenChoice.set({ fileId: 'f', text: '{}', file: {} as never }));
    show();
    const group = screen.getByRole('group', { name: 'Which Garden to keep' });
    expect(group.textContent).toContain('They are not mixed together');
    expect(screen.getByRole('button', { name: "Download this phone's Garden first" })).toBeTruthy();
    expect(screen.getByRole('button', { name: "Download the Drive's Garden first" })).toBeTruthy();
    // Sync now waits until the question is answered.
    expect((screen.getByRole('button', { name: 'Sync now' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: "Use the Drive's Garden" }));
    expect(calls).not.toContain('takeDriveGarden');
    expect(screen.getByText("This phone's Garden will be replaced by the one in your Drive.")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replace it' }));
    await vi.waitFor(() => expect(calls).toContain('takeDriveGarden'));
  });

  it('can go the other way', async () => {
    connect();
    act(() => gardenChoice.set({ fileId: 'f', text: '{}', file: {} as never }));
    show();
    fireEvent.click(screen.getByRole('button', { name: "Keep this phone's Garden" }));
    expect(screen.getByText("The Garden in your Drive will be replaced by this phone's.")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replace it' }));
    await vi.waitFor(() => expect(calls).toContain('keepThisGarden'));
  });
});
