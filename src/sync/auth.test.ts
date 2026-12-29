import { beforeEach, describe, expect, it, vi } from 'vitest';
import { beginSignIn, disconnect, finishSignIn, googleAccessToken, NeedsSignIn, resetAuthCache, SyncNotSetUp, SyncUnavailable, workerAccessToken, type AuthDeps } from './auth';
import { INITIAL, type SyncState } from './state';

// The app's side of the sign-in (issue #84): the redirect out, the code coming back, and keeping the tokens fresh with no tap.
let clock = Date.parse('2026-12-27T12:00:00Z');
let state: SyncState;
let navigated: string[];
let randoms = 0;
let worker: { refresh: 'ok' | 'revoked' | 'down'; drive: 'ok' | 'expired-once'; calls: string[]; tokens: number; clientIdStatus: number; code: 'ok' | 'bad' };

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fake: AuthDeps['fetch'] = async (url, init) => {
  const path = new URL(url, 'https://plants.ernestbaker.me').pathname;
  worker.calls.push(`${init?.method ?? 'GET'} ${path}`);
  if (path === '/auth/client') return worker.clientIdStatus === 200 ? json(200, { clientId: 'client-1' }) : json(worker.clientIdStatus, { error: 'sync_not_set_up' });
  if (path === '/oauth/token') {
    const form = new URLSearchParams(String(init?.body));
    if (form.get('grant_type') === 'authorization_code') {
      return worker.code === 'ok' ? json(200, { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3500 }) : json(400, { error: 'invalid_grant' });
    }
    if (worker.refresh === 'revoked') return json(400, { error: 'invalid_grant' });
    if (worker.refresh === 'down') return json(503, { error: 'temporarily_unavailable' });
    worker.tokens += 1;
    return json(200, { access_token: `access-${worker.tokens + 1}`, refresh_token: `refresh-${worker.tokens + 1}`, expires_in: 3500 });
  }
  if (path === '/api/drive-token') {
    const bearer = new Headers(init?.headers).get('Authorization');
    if (worker.drive === 'expired-once') {
      worker.drive = 'ok';
      return json(401, { error: 'invalid_token' });
    }
    return json(200, { accessToken: `google-for-${bearer}`, expiresAt: clock + 3500_000 });
  }
  if (path === '/api/disconnect') return json(200, { ok: true, revokedAtGoogle: true });
  return json(404, {});
};

const deps = (): AuthDeps => ({
  fetch: fake,
  now: () => clock,
  read: () => state,
  update: change => (state = change(state)),
  lock: (_name, run) => run(),
  navigate: url => navigated.push(url),
  random: () => `random-${++randoms}`,
  // Stands in for the SHA-256 hash: a different string, from which the verifier is not to be read off.
  challenge: async verifier => [...verifier].reverse().join(''),
});

beforeEach(() => {
  clock = Date.parse('2026-12-27T12:00:00Z');
  state = INITIAL;
  navigated = [];
  randoms = 0;
  worker = { refresh: 'ok', drive: 'ok', calls: [], tokens: 0, clientIdStatus: 200, code: 'ok' };
  resetAuthCache();
});

const connected = (over: Partial<SyncState> = {}) => (state = { ...INITIAL, clientId: 'client-1', refreshToken: 'refresh-1', accessToken: 'access-1', accessExpiresAt: clock + 3500_000, ...over });

describe('starting to sign in', () => {
  it('asks the Worker for the app\'s id, remembers what it needs, and goes to /authorize with PKCE', async () => {
    await beginSignIn(deps());
    expect(state.pending).toMatchObject({ clientId: 'client-1', startedAt: clock });
    const url = new URL(navigated[0], 'https://plants.ernestbaker.me');
    expect(url.pathname).toBe('/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'client-1',
      redirect_uri: `${location.origin}/sync/callback`,
      response_type: 'code',
      scope: 'sync',
      state: state.pending!.state,
      code_challenge: [...state.pending!.verifier].reverse().join(''),
      code_challenge_method: 'S256',
    });
    // The verifier stays here: it is never in the address.
    expect(navigated[0]).not.toContain(state.pending!.verifier);
  });

  it('says so when the site has no sync set up yet, and goes nowhere', async () => {
    worker.clientIdStatus = 503;
    await expect(beginSignIn(deps())).rejects.toBeInstanceOf(SyncNotSetUp);
    expect(navigated).toEqual([]);
    expect(state.pending).toBeNull();
  });

  it('says no sync is set up where there is no Worker: the app answers with a page, not an id', async () => {
    const noWorker = { ...deps(), fetch: async () => new Response('<html>the app</html>', { status: 200 }) };
    await expect(beginSignIn(noWorker)).rejects.toBeInstanceOf(SyncNotSetUp);
    expect(navigated).toEqual([]);
  });

  it('says it is unavailable when the Worker cannot be reached', async () => {
    const down = { ...deps(), fetch: async () => Promise.reject(new TypeError('offline')) };
    await expect(beginSignIn(down)).rejects.toBeInstanceOf(SyncUnavailable);
  });
});

describe('coming back from Google', () => {
  const start = async () => {
    await beginSignIn(deps());
    return state.pending!;
  };

  it('trades the code for the app\'s tokens, once, and is connected', async () => {
    const pending = await start();
    const result = await finishSignIn(`?code=c1&state=${pending.state}`, deps());
    expect(result).toEqual({ ok: true });
    expect(state).toMatchObject({ clientId: 'client-1', refreshToken: 'refresh-1', accessToken: 'access-1', accessExpiresAt: clock + 3500_000, pending: null });
    // The code is single use: trying the same address again does nothing.
    expect(await finishSignIn(`?code=c1&state=${pending.state}`, deps())).toEqual({ ok: false, reason: 'expired' });
  });

  it('sends the verifier, and no secret of the app\'s: it has none', async () => {
    const pending = await start();
    let sent = '';
    await finishSignIn(`?code=c1&state=${pending.state}`, { ...deps(), fetch: async (url, init) => ((sent = String(init?.body)), fake(url, init)) });
    const form = new URLSearchParams(sent);
    expect(form.get('code_verifier')).toBe(pending.verifier);
    expect(form.get('client_id')).toBe('client-1');
    expect(form.has('client_secret')).toBe(false);
  });

  it('refuses a return that is not the one it began: the state must match', async () => {
    await start();
    expect(await finishSignIn('?code=c1&state=somebody-elses', deps())).toEqual({ ok: false, reason: 'expired' });
    expect(state.refreshToken).toBeNull();
    expect(worker.calls.filter(call => call.includes('/oauth/token'))).toHaveLength(0);
  });

  it('refuses one that took too long, or that was never begun', async () => {
    const pending = await start();
    clock += 11 * 60_000;
    expect(await finishSignIn(`?code=c1&state=${pending.state}`, deps())).toEqual({ ok: false, reason: 'expired' });
    expect(await finishSignIn('?code=c1&state=x', deps())).toEqual({ ok: false, reason: 'expired' });
  });

  it('reports a person who said no, and does not connect', async () => {
    const pending = await start();
    expect(await finishSignIn(`?error=access_denied&state=${pending.state}`, deps())).toEqual({ ok: false, reason: 'declined' });
    expect(state.refreshToken).toBeNull();
    expect(state.pending).toBeNull();
  });

  it('reports a failed trade of the code', async () => {
    const pending = await start();
    worker.code = 'bad';
    expect(await finishSignIn(`?code=c1&state=${pending.state}`, deps())).toEqual({ ok: false, reason: 'failed' });
    expect(state.refreshToken).toBeNull();
  });
});

describe('keeping the app\'s token fresh, with no tap', () => {
  it('uses the token it has while it is good, with no request at all', async () => {
    connected();
    expect(await workerAccessToken(deps())).toBe('access-1');
    expect(worker.calls).toEqual([]);
  });

  it('renews it a little before it ends, and keeps the new refresh token the Worker rotated to', async () => {
    connected();
    clock += 3500_000 - 30_000; // 30 s left: too close
    expect(await workerAccessToken(deps())).toBe('access-2');
    expect(state).toMatchObject({ refreshToken: 'refresh-2', accessToken: 'access-2' });
    expect(state.accessExpiresAt).toBe(clock + 3500_000);
  });

  it('renews again and again, hour after hour, as long as the Worker agrees', async () => {
    connected();
    for (let hour = 1; hour <= 5; hour++) {
      clock += 3500_000;
      expect(await workerAccessToken(deps())).toBe(`access-${hour + 1}`);
    }
  });

  it('asks only once when many things ask at the same moment', async () => {
    connected({ accessExpiresAt: clock });
    const lock = { chain: Promise.resolve() as Promise<unknown> };
    const serial: AuthDeps['lock'] = <T,>(_name: string, run: () => Promise<T>) => {
      const next = lock.chain.then(run, run) as Promise<T>;
      lock.chain = next.catch(() => {});
      return next;
    };
    const tokens = await Promise.all([workerAccessToken({ ...deps(), lock: serial }), workerAccessToken({ ...deps(), lock: serial }), workerAccessToken({ ...deps(), lock: serial })]);
    expect(new Set(tokens).size).toBe(1);
    expect(worker.calls.filter(call => call.includes('/oauth/token'))).toHaveLength(1);
  });

  it('takes the other window\'s fresh token when it got there first', async () => {
    connected({ accessExpiresAt: clock });
    const other = { ...deps(), lock: async <T>(_name: string, run: () => Promise<T>) => {
      connected({ accessToken: 'from-another-window', accessExpiresAt: clock + 3500_000 });
      return run();
    } };
    expect(await workerAccessToken(other)).toBe('from-another-window');
    expect(worker.calls).toEqual([]);
  });

  it('needs a new sign-in only when the Worker says the grant is over (Google access removed)', async () => {
    connected({ accessExpiresAt: clock });
    worker.refresh = 'revoked';
    await expect(workerAccessToken(deps())).rejects.toBeInstanceOf(NeedsSignIn);
    expect(state).toMatchObject({ refreshToken: null, accessToken: null });
  });

  it('keeps the sign-in when the Worker is down or the network is: it is only unavailable', async () => {
    connected({ accessExpiresAt: clock });
    worker.refresh = 'down';
    await expect(workerAccessToken(deps())).rejects.toBeInstanceOf(SyncUnavailable);
    expect(state.refreshToken).toBe('refresh-1');
    const offline = { ...deps(), fetch: async () => Promise.reject(new TypeError('offline')) };
    await expect(workerAccessToken(offline)).rejects.toBeInstanceOf(SyncUnavailable);
    expect(state.refreshToken).toBe('refresh-1');
  });

  it('needs a sign-in when it was never signed in', async () => {
    await expect(workerAccessToken(deps())).rejects.toBeInstanceOf(NeedsSignIn);
  });
});

describe('the Google access token for the Drive', () => {
  it('is fetched with the app\'s token, and kept until close to its end', async () => {
    connected();
    expect(await googleAccessToken(deps())).toBe('google-for-Bearer access-1');
    expect(await googleAccessToken(deps())).toBe('google-for-Bearer access-1');
    expect(worker.calls.filter(call => call.includes('drive-token'))).toHaveLength(1);
    clock += 3500_000 - 30_000;
    await googleAccessToken(deps());
    expect(worker.calls.filter(call => call.includes('drive-token'))).toHaveLength(2);
  });

  it('renews the app\'s token and tries again once when the Worker says the token is no good', async () => {
    connected();
    worker.drive = 'expired-once';
    expect(await googleAccessToken(deps())).toBe('google-for-Bearer access-2');
  });

  it('can be told to fetch a fresh one when the Drive turned the old one down', async () => {
    connected();
    await googleAccessToken(deps());
    await googleAccessToken(deps(), { fresh: true });
    expect(worker.calls.filter(call => call.includes('drive-token'))).toHaveLength(2);
  });
});

describe('disconnecting', () => {
  it('tells the Worker, which ends it at Google, and forgets everything on this device', async () => {
    connected({ lastSyncedAt: '2026-12-27T11:00:00Z' });
    expect(await disconnect(deps())).toEqual({ revoked: true });
    expect(worker.calls).toContain('POST /api/disconnect');
    expect(state).toMatchObject({ refreshToken: null, accessToken: null, clientId: null, lastSyncedAt: null, lastResult: null });
  });

  it('still disconnects here when the Worker cannot be reached, and says it could not end it there', async () => {
    connected();
    const offline = { ...deps(), fetch: vi.fn(async () => Promise.reject(new TypeError('offline'))) };
    expect(await disconnect(offline)).toEqual({ revoked: false });
    expect(state.refreshToken).toBeNull();
  });
});
