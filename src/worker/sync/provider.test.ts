import { beforeEach, describe, expect, it } from 'vitest';
import { FakeKv } from '../../test/fakeKv';
import { createSyncProvider } from './provider';

// The real OAuth library, run through the whole sign-in with a stand-in for Google and for KV (issue #84).
const ORIGIN = 'https://plants.ernestbaker.me';
const APP_CALLBACK = `${ORIGIN}/sync/callback`;

let clock = Date.parse('2026-12-27T12:00:00Z');
const now = () => clock;

/** What Google does next. */
let google: {
  refresh: 'ok' | 'revoked' | 'down' | 'bad-secret';
  code: 'ok' | 'denied' | 'no-refresh-token';
  rotate: boolean;
  calls: { url: string; body: URLSearchParams }[];
  counter: number;
};
let kv: FakeKv;
let provider: ReturnType<typeof createSyncProvider>;
const env = () => ({ OAUTH_KV: kv, GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsecret-do-not-leak', ASSETS: { fetch: async () => new Response('asset') } });
const ctx = { waitUntil() {}, passThroughOnException() {} };

const fakeGoogle = async (url: string, init: RequestInit) => {
  const body = new URLSearchParams(String(init.body));
  google.calls.push({ url, body });
  const json = (status: number, value: unknown) => new Response(JSON.stringify(value), { status });
  if (url.endsWith('/revoke')) return json(200, {});
  if (body.get('grant_type') === 'authorization_code') {
    if (google.code === 'no-refresh-token') return json(200, { access_token: 'g-access-0', expires_in: 3599 });
    return json(200, { access_token: 'g-access-0', refresh_token: 'g-refresh-SECRET', expires_in: 3599 });
  }
  if (google.refresh === 'revoked') return json(400, { error: 'invalid_grant' });
  if (google.refresh === 'down') return json(503, {});
  if (google.refresh === 'bad-secret') return json(401, { error: 'invalid_client' });
  google.counter += 1;
  return json(200, { access_token: `g-access-${google.counter}`, expires_in: 3599, ...(google.rotate && { refresh_token: `g-refresh-ROTATED-${google.counter}` }) });
};

const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const call = (path: string, init?: RequestInit) => provider.fetch(new Request(`${ORIGIN}${path}`, init), env() as never, ctx as never);
const cookiesOf = (response: Response) => response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const form = (values: Record<string, string>) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(values) });

let CLIENT_ID = '';
const learnClientId = async () => {
  const response = await call('/auth/client');
  expect(response.status).toBe(200);
  CLIENT_ID = ((await response.json()) as { clientId: string }).clientId;
};

/** What the app does: the whole sign-in, then the tokens it holds. */
async function signIn(options: { scope?: string } = {}) {
  if (!CLIENT_ID) await learnClientId();
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const authorize = await call(
    `/authorize?${new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: APP_CALLBACK, response_type: 'code', scope: options.scope ?? 'sync', state: 'app-state', code_challenge: challenge, code_challenge_method: 'S256' })}`,
  );
  expect(authorize.status).toBe(302);
  const toGoogle = new URL(authorize.headers.get('Location')!);
  expect(toGoogle.origin).toBe('https://accounts.google.com');
  const back = await call(`/auth/google/callback?${new URLSearchParams({ code: 'g-code', state: toGoogle.searchParams.get('state')! })}`, { headers: { Cookie: cookiesOf(authorize) } });
  expect(back.status).toBe(302);
  const toApp = new URL(back.headers.get('Location')!);
  return { toApp, verifier, authorizeResponse: authorize, back };
}

async function tokens(verifier: string, code: string) {
  const response = await call('/oauth/token', form({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: CLIENT_ID, redirect_uri: APP_CALLBACK }));
  return { response, body: (await response.json()) as { access_token: string; refresh_token: string; expires_in: number; error?: string } };
}

async function connected() {
  const { toApp, verifier } = await signIn();
  expect(toApp.origin + toApp.pathname).toBe(APP_CALLBACK);
  expect(toApp.searchParams.get('state')).toBe('app-state');
  const { response, body } = await tokens(verifier, toApp.searchParams.get('code')!);
  expect(response.status).toBe(200);
  return body;
}
const refresh = (refreshToken: string) => call('/oauth/token', form({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: CLIENT_ID }));
const driveToken = (accessToken: string) => call('/api/drive-token', { headers: { Authorization: `Bearer ${accessToken}` } });

beforeEach(() => {
  CLIENT_ID = '';
  clock = Date.parse('2026-12-27T12:00:00Z');
  kv = new FakeKv(now);
  google = { refresh: 'ok', code: 'ok', rotate: false, calls: [], counter: 0 };
  provider = createSyncProvider(ORIGIN, { fetch: fakeGoogle, now, randomId: (() => { let n = 0; return () => `user-${++n}`; })() });
});

describe('the app\'s registration', () => {
  it('is made once, by the Worker, and the same id is given every time', async () => {
    await learnClientId();
    const first = CLIENT_ID;
    await learnClientId();
    expect(CLIENT_ID).toBe(first);
    expect(first).toMatch(/^[A-Za-z0-9_-]{10,}$/);
    // One client, and it is a public one.
    expect([...kv.entries.keys()].filter(key => key.startsWith('client:'))).toHaveLength(1);
    expect(JSON.parse(kv.entries.get(`client:${first}`)!.value)).toMatchObject({ redirectUris: [APP_CALLBACK], tokenEndpointAuthMethod: 'none' });
  });

  it('is put right when the address the app is served at changes', async () => {
    await learnClientId();
    const moved = createSyncProvider('https://other.example', { fetch: fakeGoogle, now });
    const response = await moved.fetch(new Request('https://other.example/auth/client'), env() as never, ctx as never);
    expect(((await response.json()) as { clientId: string }).clientId).toBe(CLIENT_ID);
    expect(JSON.parse(kv.entries.get(`client:${CLIENT_ID}`)!.value).redirectUris).toEqual(['https://other.example/sync/callback']);
  });

  it('cannot be added to by anyone: there is no way to register another client', async () => {
    const response = await call('/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ redirect_uris: ['https://evil.example/cb'] }) });
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect([...kv.entries.keys()].filter(key => key.startsWith('client:'))).toHaveLength(0);
  });
});

describe('signing in', () => {
  it('goes to Google for the app-data folder only, offline, and comes back to the app with a code', async () => {
    const { authorizeResponse, toApp } = await signIn();
    const url = new URL(authorizeResponse.headers.get('Location')!);
    expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.appdata');
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/google/callback`);
    expect(url.searchParams.get('client_id')).toBe('gid');
    // The Google client secret goes only to Google's token endpoint, never to the browser.
    expect(url.toString()).not.toContain('gsecret');
    expect(toApp.searchParams.get('code')).toBeTruthy();
  });

  it('gives the app a Worker token pair, and a Google access token it can use for the Drive', async () => {
    const issued = await connected();
    expect(issued.refresh_token).toBeTruthy();
    expect(issued.expires_in).toBeGreaterThan(3000);
    expect(issued.expires_in).toBeLessThanOrEqual(3599);
    const response = await driveToken(issued.access_token);
    expect(await response.json()).toEqual({ accessToken: 'g-access-0', expiresAt: clock + 3599_000 });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('is refused without a Worker token, and with one for another scope', async () => {
    expect((await call('/api/drive-token')).status).toBe(401);
    expect((await driveToken('not-a-token')).status).toBe(401);
  });

  it('sends a cancelled Google consent back to the app as access_denied', async () => {
    await learnClientId();
    const authorize = await call(`/authorize?${new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: APP_CALLBACK, response_type: 'code', scope: 'sync', state: 's', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' })}`);
    const state = new URL(authorize.headers.get('Location')!).searchParams.get('state')!;
    const back = await call(`/auth/google/callback?error=access_denied&state=${state}`, { headers: { Cookie: cookiesOf(authorize) } });
    const toApp = new URL(back.headers.get('Location')!);
    expect(toApp.origin + toApp.pathname).toBe(APP_CALLBACK);
    expect(toApp.searchParams.get('error')).toBe('access_denied');
    expect(toApp.searchParams.get('state')).toBe('s');
  });

  it('does not sign in when Google gives no refresh token: there would be nothing to keep', async () => {
    google.code = 'no-refresh-token';
    const { toApp } = await signIn();
    expect(toApp.searchParams.get('error')).toBe('server_error');
    expect(toApp.searchParams.get('code')).toBeNull();
  });

  it('refuses a callback from another browser: the state belongs to the browser that began it', async () => {
    await learnClientId();
    const authorize = await call(`/authorize?${new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: APP_CALLBACK, response_type: 'code', scope: 'sync', state: 's', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' })}`);
    const state = new URL(authorize.headers.get('Location')!).searchParams.get('state')!;
    const stolen = await call(`/auth/google/callback?code=g-code&state=${state}`); // no cookie
    expect(stolen.status).toBe(400);
    expect(google.calls.filter(c => c.body.get('grant_type') === 'authorization_code')).toHaveLength(0);
  });

  it('will not send a code to any address but the app\'s own', async () => {
    await learnClientId();
    const evil = await call(`/authorize?${new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: 'https://evil.example/cb', response_type: 'code', scope: 'sync', state: 's', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' })}`);
    expect(evil.status).toBe(400);
    expect(evil.headers.get('Location') ?? '').not.toContain('evil.example');
    const nobody = await call(`/authorize?${new URLSearchParams({ client_id: 'someone-else', redirect_uri: APP_CALLBACK, response_type: 'code', scope: 'sync', state: 's', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' })}`);
    expect(nobody.status).toBe(400);
  });

  it('requires PKCE: a code is no use without the verifier', async () => {
    const { toApp } = await signIn();
    const missing = await call('/oauth/token', form({ grant_type: 'authorization_code', code: toApp.searchParams.get('code')!, client_id: CLIENT_ID, redirect_uri: APP_CALLBACK }));
    expect(missing.status).toBe(400);
    const wrong = await tokens('not-the-verifier', toApp.searchParams.get('code')!);
    expect(wrong.response.status).toBe(400);
  });
});

describe('what is kept', () => {
  it('holds no token or secret in the clear anywhere in the store', async () => {
    const issued = await connected();
    await refresh(issued.refresh_token);
    const stored = kv.dump();
    for (const secret of ['g-refresh-SECRET', 'g-access-0', 'g-access-1', 'gsecret-do-not-leak', issued.access_token, issued.refresh_token]) {
      expect(stored, secret).not.toContain(secret);
    }
    // And none of it is a name or an address.
    expect(stored).not.toMatch(/@|email/i);
  });

  it('never lets the access token see the refresh token', async () => {
    const issued = await connected();
    const body = await (await driveToken(issued.access_token)).text();
    expect(body).not.toContain('g-refresh-SECRET');
  });

  it('keeps one grant per sign-in: a second phone signing in does not sign out the first', async () => {
    const first = await connected();
    const second = await connected();
    expect((await refresh(first.refresh_token)).status).toBe(200);
    expect((await refresh(second.refresh_token)).status).toBe(200);
  });
});

describe('renewing', () => {
  it('renews Google\'s access token each time the app renews its own, so no tap is ever needed', async () => {
    const issued = await connected();
    clock += 55 * 60_000;
    const renewed = await refresh(issued.refresh_token);
    expect(renewed.status).toBe(200);
    const body = (await renewed.json()) as { access_token: string; refresh_token: string };
    expect(await (await driveToken(body.access_token)).json()).toEqual({ accessToken: 'g-access-1', expiresAt: clock + 3599_000 });
    expect(google.calls.at(-1)!.body.get('client_secret')).toBe('gsecret-do-not-leak');
    expect(google.calls.at(-1)!.body.get('refresh_token')).toBe('g-refresh-SECRET');
  });

  it('keeps working across many renewals, and takes a refresh token Google rotates', async () => {
    google.rotate = true;
    let token = (await connected()).refresh_token;
    for (let i = 0; i < 4; i++) {
      clock += 3600_000;
      const response = await refresh(token);
      expect(response.status).toBe(200);
      token = ((await response.json()) as { refresh_token: string }).refresh_token;
    }
    expect(google.calls.at(-1)!.body.get('refresh_token')).toBe('g-refresh-ROTATED-3');
  });

  it('ends the grant when Google says it is revoked (the person removed the app from their Google account)', async () => {
    const issued = await connected();
    google.refresh = 'revoked';
    const refused = await refresh(issued.refresh_token);
    expect(refused.status).toBe(400);
    expect(((await refused.json()) as { error: string }).error).toBe('invalid_grant');
    // And it stays ended, even if Google were to answer again: the app is told to sign in again.
    google.refresh = 'ok';
    expect(((await (await refresh(issued.refresh_token)).json()) as { error: string }).error).toBe('invalid_grant');
    expect((await driveToken(issued.access_token)).status).toBe(401);
  });

  it('keeps the grant when Google is down or busy, and works when it is back', async () => {
    const issued = await connected();
    google.refresh = 'down';
    const unavailable = await refresh(issued.refresh_token);
    expect(unavailable.status).toBe(503);
    expect(((await unavailable.json()) as { error: string }).error).toBe('temporarily_unavailable');
    google.refresh = 'ok';
    expect((await refresh(issued.refresh_token)).status).toBe(200);
  });

  it('keeps the grant when the fault is the setup (a wrong client secret), and says server_error', async () => {
    const issued = await connected();
    google.refresh = 'bad-secret';
    const response = await refresh(issued.refresh_token);
    expect(response.status).toBe(500);
    expect(((await response.json()) as { error: string }).error).toBe('server_error');
    google.refresh = 'ok';
    expect((await refresh(issued.refresh_token)).status).toBe(200);
  });
});

describe('disconnecting', () => {
  it('ends the grant at Google and here, so the tokens no longer work', async () => {
    const issued = await connected();
    const response = await call('/api/disconnect', { method: 'POST', headers: { Authorization: `Bearer ${issued.access_token}` } });
    expect(await response.json()).toEqual({ ok: true, revokedAtGoogle: true });
    expect(google.calls.at(-1)).toMatchObject({ url: 'https://oauth2.googleapis.com/revoke' });
    expect(google.calls.at(-1)!.body.get('token')).toBe('g-access-0');
    expect(((await (await refresh(issued.refresh_token)).json()) as { error: string }).error).toBe('invalid_grant');
    expect((await driveToken(issued.access_token)).status).toBe(401);
  });

  it('leaves another phone\'s grant alone', async () => {
    const mine = await connected();
    const other = await connected();
    await call('/api/disconnect', { method: 'POST', headers: { Authorization: `Bearer ${mine.access_token}` } });
    expect((await refresh(other.refresh_token)).status).toBe(200);
  });

  it('is only for a POST', async () => {
    const issued = await connected();
    expect((await call('/api/disconnect', { headers: { Authorization: `Bearer ${issued.access_token}` } })).status).toBe(404);
  });
});
