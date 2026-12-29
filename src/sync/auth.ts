// The app's side of the Drive sign-in (issue #84). The app signs in to the Worker (not to Google) with the authorization
// code flow and PKCE, by redirect, and then renews its own token with a plain request, so a tap is only ever needed once.
// The Worker holds Google's refresh token and hands out a Google access token for the Drive.
import { readSyncState, updateSyncState, INITIAL, type SyncState } from './state';

/** The sign-in was never made, or Google access was removed: the person has to sign in again. */
export class NeedsSignIn extends Error {}
/** The Worker or the network did not answer: nothing is lost, try again later. */
export class SyncUnavailable extends Error {}
/** This site has no sync set up yet (the Worker has no KV namespace or Google settings). */
export class SyncNotSetUp extends Error {}

export interface AuthDeps {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  now: () => number;
  read: () => SyncState;
  update: (change: (state: SyncState) => SyncState) => SyncState;
  /** One at a time across this app's windows, so two of them do not both spend one refresh token. */
  lock: <T>(name: string, run: () => Promise<T>) => Promise<T>;
  navigate: (url: string) => void;
  random: (bytes: number) => string;
  challenge: (verifier: string) => Promise<string>;
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const browserDeps: AuthDeps = {
  fetch: (url, init) => fetch(url, init),
  now: () => Date.now(),
  read: readSyncState,
  update: updateSyncState,
  lock: (name, run) => (navigator.locks ? navigator.locks.request(name, run) : run()),
  navigate: url => location.assign(url),
  random: bytes => base64url(crypto.getRandomValues(new Uint8Array(bytes))),
  challenge: async verifier => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))),
};

/** A sign-in that is not finished in this long is dropped. */
const SIGN_IN_MINUTES = 10;
/** A token this close to its end is renewed first. */
const SKEW_MS = 60_000;
const TOKEN_LOCK = 'plant-dashboard:sync-token';

export async function beginSignIn(deps: AuthDeps = browserDeps) {
  let response: Response;
  try {
    response = await deps.fetch('/auth/client');
  } catch {
    throw new SyncUnavailable();
  }
  if (response.status === 503 || response.status === 404) throw new SyncNotSetUp();
  if (!response.ok) throw new SyncUnavailable();
  // Anywhere the Worker is not (a dev server, a preview) the answer is the app itself, which is not JSON.
  const found = (await response.json().catch(() => null)) as { clientId?: unknown } | null;
  if (typeof found?.clientId !== 'string') throw new SyncNotSetUp();
  const { clientId } = found;
  const verifier = deps.random(32);
  const state = deps.random(16);
  deps.update(current => ({ ...current, pending: { clientId, verifier, state, startedAt: deps.now() } }));
  deps.navigate(
    `/authorize?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${location.origin}/sync/callback`,
      response_type: 'code',
      scope: 'sync',
      state,
      code_challenge: await deps.challenge(verifier),
      code_challenge_method: 'S256',
    })}`,
  );
}

export type SignInResult = { ok: true } | { ok: false; reason: 'expired' | 'declined' | 'failed' };

/** The address the person lands on after Google: `search` is its query string. */
export async function finishSignIn(search: string, deps: AuthDeps = browserDeps): Promise<SignInResult> {
  const params = new URLSearchParams(search);
  const { pending } = deps.read();
  if (!pending || params.get('state') !== pending.state || deps.now() - pending.startedAt > SIGN_IN_MINUTES * 60_000) {
    return { ok: false, reason: 'expired' };
  }
  // Single use, whatever happens next.
  deps.update(current => ({ ...current, pending: null }));
  if (params.get('error')) return { ok: false, reason: params.get('error') === 'access_denied' ? 'declined' : 'failed' };
  const code = params.get('code');
  if (!code) return { ok: false, reason: 'failed' };
  try {
    const response = await deps.fetch('/oauth/token', form({ grant_type: 'authorization_code', code, code_verifier: pending.verifier, client_id: pending.clientId, redirect_uri: `${location.origin}/sync/callback` }));
    if (!response.ok) return { ok: false, reason: 'failed' };
    const issued = (await response.json()) as TokenResponse;
    deps.update(current => ({ ...current, ...tokensFrom(issued, deps.now()), clientId: pending.clientId }));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}
const tokensFrom = (issued: TokenResponse, now: number) => ({ accessToken: issued.access_token, refreshToken: issued.refresh_token, accessExpiresAt: now + issued.expires_in * 1000 });
const form = (values: Record<string, string>): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(values) });

/** Renews the app's token. Inside the lock, after looking again: another window may just have done it. */
async function renew(deps: AuthDeps, force: boolean): Promise<string> {
  return deps.lock(TOKEN_LOCK, async () => {
    const current = deps.read();
    if (!force && current.accessToken && current.accessExpiresAt - deps.now() > SKEW_MS) return current.accessToken;
    if (!current.refreshToken || !current.clientId) throw new NeedsSignIn();
    let response: Response;
    try {
      response = await deps.fetch('/oauth/token', form({ grant_type: 'refresh_token', refresh_token: current.refreshToken, client_id: current.clientId }));
    } catch {
      throw new SyncUnavailable();
    }
    if (response.status === 400 || response.status === 401) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === 'invalid_grant' || body.error === 'invalid_client') {
        // Google access was removed (or the grant is long gone): signing in again is the only way on.
        deps.update(() => ({ ...INITIAL, lastSyncedAt: current.lastSyncedAt }));
        cache = null;
        throw new NeedsSignIn();
      }
    }
    if (!response.ok) throw new SyncUnavailable();
    const issued = (await response.json()) as TokenResponse;
    // The Worker's refresh token rotates: the new one is kept the moment it arrives.
    deps.update(state => ({ ...state, ...tokensFrom(issued, deps.now()) }));
    return issued.access_token;
  });
}

/** The app's token, good for a while. Renewed with no tap. */
export const workerAccessToken = (deps: AuthDeps = browserDeps) => renew(deps, false);

let cache: { token: string; expiresAt: number } | null = null;
export const resetAuthCache = () => {
  cache = null;
};

/** A Google access token for the Drive, held in memory only. */
export async function googleAccessToken(deps: AuthDeps = browserDeps, { fresh = false }: { fresh?: boolean } = {}): Promise<string> {
  if (!fresh && cache && cache.expiresAt - deps.now() > SKEW_MS) return cache.token;
  const ask = async (access: string) => {
    try {
      return await deps.fetch('/api/drive-token', { headers: { Authorization: `Bearer ${access}` } });
    } catch {
      throw new SyncUnavailable();
    }
  };
  let response = await ask(await renew(deps, false));
  // The Worker did not accept the token (it ended early, or the grant was reset): renew and ask once more.
  if (response.status === 401) response = await ask(await renew(deps, true));
  if (!response.ok) throw new SyncUnavailable();
  const { accessToken, expiresAt } = (await response.json()) as { accessToken: string; expiresAt: number };
  cache = { token: accessToken, expiresAt };
  return accessToken;
}

/** Ends the sync: at Google through the Worker if it can be reached, and here in any case. */
export async function disconnect(deps: AuthDeps = browserDeps): Promise<{ revoked: boolean }> {
  let revoked = false;
  try {
    const access = await workerAccessToken(deps);
    const response = await deps.fetch('/api/disconnect', { method: 'POST', headers: { Authorization: `Bearer ${access}` } });
    revoked = response.ok;
  } catch {
    // Offline, or already signed out: the grant is dropped here anyway, and idles out at the Worker.
  }
  deps.update(() => INITIAL);
  cache = null;
  return { revoked };
}
