import { describe, expect, it, vi } from 'vitest';
import { authorizeUrl, endpoints, exchangeCode, GoogleError, refreshAccess, revokeToken, SCOPE } from './google';

const env = { GOOGLE_CLIENT_ID: 'client-id', GOOGLE_CLIENT_SECRET: 'client-secret' };
const NOW = Date.parse('2026-12-27T12:00:00Z');

const answer = (status: number, body: unknown) => vi.fn((...args: [string, RequestInit]) => Promise.resolve(args && new Response(JSON.stringify(body), { status })));
const form = (fetcher: ReturnType<typeof answer>) => new URLSearchParams(String(fetcher.mock.calls[0][1].body));

describe('the sign-in address', () => {
  it('asks for the app-data folder only, offline, with consent, and PKCE', () => {
    const url = new URL(authorizeUrl(env, { redirectUri: 'https://plants.ernestbaker.me/auth/google/callback', state: 's1', challenge: 'c1' }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      redirect_uri: 'https://plants.ernestbaker.me/auth/google/callback',
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/drive.appdata',
      access_type: 'offline',
      prompt: 'consent',
      state: 's1',
      code_challenge: 'c1',
      code_challenge_method: 'S256',
    });
    expect(SCOPE).toBe('https://www.googleapis.com/auth/drive.appdata');
  });

  it('uses Google, unless a test stand-in is named', () => {
    expect(endpoints({}).token).toBe('https://oauth2.googleapis.com/token');
    expect(endpoints({ GOOGLE_TEST_ORIGIN: 'http://localhost:9' }).token).toBe('http://localhost:9/token');
  });
});

describe('exchanging the code', () => {
  it('sends the secret and the PKCE verifier, and gives both tokens and when the access one ends', async () => {
    const fetcher = answer(200, { access_token: 'at', refresh_token: 'rt', expires_in: 3599, scope: SCOPE });
    const tokens = await exchangeCode(env, { code: 'code1', verifier: 'v1', redirectUri: 'https://x/cb' }, fetcher, () => NOW);
    expect(tokens).toEqual({ accessToken: 'at', refreshToken: 'rt', expiresAt: NOW + 3599_000 });
    expect(fetcher.mock.calls[0][0]).toBe('https://oauth2.googleapis.com/token');
    expect(Object.fromEntries(form(fetcher))).toEqual({
      grant_type: 'authorization_code',
      code: 'code1',
      code_verifier: 'v1',
      redirect_uri: 'https://x/cb',
      client_id: 'client-id',
      client_secret: 'client-secret',
    });
  });

  it('is rejected, not revoked, when Google refuses the code', async () => {
    await expect(exchangeCode(env, { code: 'x', verifier: 'v', redirectUri: 'u' }, answer(400, { error: 'invalid_grant' }))).rejects.toMatchObject({ kind: 'rejected' });
    await expect(exchangeCode(env, { code: 'x', verifier: 'v', redirectUri: 'u' }, answer(400, { error: 'redirect_uri_mismatch' }))).rejects.toMatchObject({ kind: 'rejected' });
  });
});

describe('renewing the access token', () => {
  it('sends the refresh token and the secret, and keeps the refresh token when Google sends no new one', async () => {
    const fetcher = answer(200, { access_token: 'at2', expires_in: 3600 });
    const tokens = await refreshAccess(env, 'rt', fetcher, () => NOW);
    expect(tokens).toEqual({ accessToken: 'at2', refreshToken: undefined, expiresAt: NOW + 3600_000 });
    expect(Object.fromEntries(form(fetcher))).toEqual({ grant_type: 'refresh_token', refresh_token: 'rt', client_id: 'client-id', client_secret: 'client-secret' });
  });

  it('takes a new refresh token when Google rotates it', async () => {
    const tokens = await refreshAccess(env, 'rt', answer(200, { access_token: 'a', refresh_token: 'rt2', expires_in: 3600 }), () => NOW);
    expect(tokens.refreshToken).toBe('rt2');
  });

  it('says "revoked" only for invalid_grant: the person removed the app from their Google account', async () => {
    await expect(refreshAccess(env, 'rt', answer(400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }))).rejects.toMatchObject({ kind: 'revoked' });
  });

  it('says "unavailable" for Google being down, rate limiting, or the network failing, so the grant is kept', async () => {
    for (const status of [429, 500, 502, 503]) {
      await expect(refreshAccess(env, 'rt', answer(status, {}))).rejects.toMatchObject({ kind: 'unavailable' });
    }
    await expect(refreshAccess(env, 'rt', vi.fn((...args: [string, RequestInit]): Promise<Response> => Promise.reject(new TypeError(`network ${args.length}`))))).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('says "rejected", and never "revoked", for a wrong client secret or ID: that is a setup fault, not the person', async () => {
    for (const error of ['invalid_client', 'unauthorized_client', 'invalid_request']) {
      await expect(refreshAccess(env, 'rt', answer(401, { error }))).rejects.toMatchObject({ kind: 'rejected' });
    }
  });

  it('treats an answer with no access token as a fault, not as success', async () => {
    await expect(refreshAccess(env, 'rt', answer(200, { nothing: true }))).rejects.toBeInstanceOf(GoogleError);
  });

  it('does not put the refresh token or secret into an error message', async () => {
    try {
      await refreshAccess(env, 'secret-refresh-token', answer(400, { error: 'invalid_grant' }));
    } catch (error) {
      expect(String((error as Error).message)).not.toMatch(/secret-refresh-token|client-secret/);
    }
  });
});

describe('revoking at Google', () => {
  it('sends the token, and reports whether Google took it', async () => {
    const fetcher = answer(200, {});
    expect(await revokeToken(env, 'at', fetcher)).toBe(true);
    expect(fetcher.mock.calls[0][0]).toBe('https://oauth2.googleapis.com/revoke');
    expect(Object.fromEntries(form(fetcher))).toEqual({ token: 'at' });
    expect(await revokeToken(env, 'at', answer(400, { error: 'invalid_token' }))).toBe(false);
    expect(await revokeToken(env, 'at', vi.fn((...args: [string, RequestInit]): Promise<Response> => Promise.reject(new TypeError(`x ${args.length}`))))).toBe(false);
  });
});
