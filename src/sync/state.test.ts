import { beforeEach, describe, expect, it } from 'vitest';
import { INITIAL, isConnected, readState, readSyncState, syncState, updateSyncState } from './state';

describe('reading the stored sync state', () => {
  it('is empty when nothing, or something unreadable, was stored', () => {
    expect(readState(null)).toEqual(INITIAL);
    expect(readState('not json')).toEqual(INITIAL);
    expect(readState('42')).toEqual(INITIAL);
  });

  it('keeps what is sound and drops what is not', () => {
    const state = readState(JSON.stringify({ clientId: 'c', refreshToken: 'r', accessToken: 5, accessExpiresAt: 'soon', lastSyncedAt: '2026-12-27T10:00:00Z', lastResult: { at: 'x', outcome: 'ok' }, pending: { clientId: 'c' } }));
    expect(state).toMatchObject({ clientId: 'c', refreshToken: 'r', accessToken: null, accessExpiresAt: 0, lastSyncedAt: '2026-12-27T10:00:00Z', pending: null });
    expect(state.lastResult).toEqual({ at: 'x', outcome: 'ok' });
  });

  it('is connected when it holds a refresh token', () => {
    expect(isConnected(INITIAL)).toBe(false);
    expect(isConnected({ ...INITIAL, refreshToken: 'r' })).toBe(true);
  });
});

describe('updating it', () => {
  beforeEach(() => {
    localStorage.clear();
    syncState.set(INITIAL);
  });

  it('writes to the device, and tells whoever is watching', () => {
    updateSyncState(state => ({ ...state, refreshToken: 'r1' }));
    expect(readSyncState().refreshToken).toBe('r1');
    expect(syncState.get().refreshToken).toBe('r1');
  });

  it('builds on what another window stored, not on what this one last saw', () => {
    updateSyncState(state => ({ ...state, refreshToken: 'r1' }));
    // Another window stores a token while this one still holds the old state in memory.
    localStorage.setItem('plant-dashboard:sync', JSON.stringify({ ...readSyncState(), refreshToken: 'r2' }));
    updateSyncState(state => ({ ...state, lastSyncedAt: '2026-12-27T10:00:00Z' }));
    expect(readSyncState()).toMatchObject({ refreshToken: 'r2', lastSyncedAt: '2026-12-27T10:00:00Z' });
  });
});
