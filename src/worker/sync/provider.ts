// The sync sign-in (issue #84, decided by the owner on #83): a Worker that signs the app in to Google with the
// authorization code flow and keeps each person's Google refresh token, so the app never needs a tap to renew.
//
// Cloudflare's workers-oauth-provider is the OAuth server between the app and Google. The app is its one client
// (pre-registered below, public, PKCE). Google is the "upstream": the sign-in step sends the person to Google and, on
// the way back, the Google tokens are stored as the grant's `props`, which the library encrypts with a key only the
// app's own tokens can unwrap. Nothing here keeps garden data, a name, an email address or a Google user id: a grant is
// filed under a random id made at sign-in.
import { AuthorizationError, authorizationErrorRedirect, OAuthError, OAuthProvider, type AuthRequest, type OAuthHelpers } from '@cloudflare/workers-oauth-provider';
import { authorizeUrl, exchangeCode, GoogleError, refreshAccess, revokeToken } from './google';
import type { SyncEnv } from './env';

/** Where the id of the one client (the app itself) is remembered. The library makes the id up itself; it cannot be chosen. */
const CLIENT_KEY = 'plant-dashboard:client';
/** What the app is let do: ask for its Google access token, and disconnect. */
export const SYNC_SCOPE = 'sync';

const DAY = 24 * 60 * 60;
/** Google lets a refresh token sit unused for six months, so a grant lives as long as it is used and goes after as long idle. */
export const IDLE_DAYS = 180;
/** Never so short that a clock a little off hands out an access token already out of date. */
const SPARE_SECONDS = 60;

/** What the grant keeps: the one thing that must last. Seen only when the app presents its refresh token. */
export interface GrantProps {
  googleRefreshToken: string;
}
/** What an access token carries: a Google access token for about an hour. Never the refresh token. */
export interface AccessProps {
  googleAccessToken: string;
  /** Epoch milliseconds. */
  googleExpiresAt: number;
}
/** What `completeAuthorization` is given at the callback, before the first exchange splits it in two. */
type FirstProps = GrantProps & AccessProps;

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;
export interface Deps {
  fetch?: Fetcher;
  now?: () => number;
  randomId?: () => string;
}

const text = (status: number, body: string) =>
  new Response(`${body}\n`, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function challengeFor(verifier: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}

type Helpers = OAuthHelpers;
type WithHelpers = SyncEnv & { OAUTH_PROVIDER: Helpers };

/** `ttl` for an access token: as long as Google's, less a margin. */
const accessTtl = (expiresAt: number, now: number) => Math.max(SPARE_SECONDS, Math.floor((expiresAt - now) / 1000) - SPARE_SECONDS);

export function createSyncProvider(origin: string, deps: Deps = {}) {
  const fetcher: Fetcher = deps.fetch ?? ((url, init) => fetch(url, init));
  const now = deps.now ?? Date.now;
  const randomId = deps.randomId ?? (() => crypto.randomUUID());
  const googleRedirect = `${origin}/auth/google/callback`;
  const appRedirect = `${origin}/sync/callback`;

  /**
   * The app is registered here, once, by this code, so there is nothing to register by hand. The values are fixed, not the
   * request's. The library chooses the client's id, so the id is remembered and the app asks for it (`/auth/client`).
   */
  async function ensureClient(env: WithHelpers): Promise<string> {
    const oauth = env.OAUTH_PROVIDER;
    const store = env.OAUTH_KV as { get(key: string): Promise<string | null>; put(key: string, value: string): Promise<void> };
    const remembered = await store.get(CLIENT_KEY);
    const known = remembered ? await oauth.lookupClient(remembered) : null;
    const details = { redirectUris: [appRedirect], clientName: 'Plant Dashboard', tokenEndpointAuthMethod: 'none', grantTypes: ['authorization_code', 'refresh_token'], responseTypes: ['code'] };
    if (known) {
      // The address the app is served at is part of the registration: keep it right if the address ever moves.
      if (known.redirectUris.length !== 1 || known.redirectUris[0] !== appRedirect) await oauth.updateClient(known.clientId, details);
      return known.clientId;
    }
    const created = await oauth.createClient(details);
    await store.put(CLIENT_KEY, created.clientId);
    return created.clientId;
  }

  async function authorize(request: Request, env: WithHelpers) {
    const oauth = env.OAUTH_PROVIDER;
    let parsed;
    try {
      parsed = await oauth.parseAuthRequest(request);
    } catch (error) {
      if (error instanceof AuthorizationError) {
        // Only a request the library could attribute to the app is sent back to it.
        return error.redirectTo ? new Response(null, { status: 302, headers: { Location: error.redirectTo, 'Cache-Control': 'no-store' } }) : text(400, 'This sign-in link is not valid. Start again from the app.');
      }
      throw error;
    }
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
    // The app is the only client and is registered here, so there is nothing to ask the person before Google does.
    const { state, headers } = await oauth.beginUpstream(parsed, { data: { verifier } });
    headers.set('Location', authorizeUrl(env, { redirectUri: googleRedirect, state, challenge: await challengeFor(verifier) }));
    headers.set('Cache-Control', 'no-store');
    return new Response(null, { status: 302, headers });
  }

  async function callback(request: Request, env: WithHelpers) {
    const oauth = env.OAUTH_PROVIDER;
    let resumed;
    try {
      resumed = await oauth.finishUpstream(request);
    } catch (error) {
      if (error instanceof AuthorizationError) return text(400, 'This sign-in expired, or was started in another browser. Start again from the app.');
      throw error;
    }
    const { request: original, data, headers } = resumed as { request: AuthRequest; data: { verifier: string }; headers: Headers };
    const back = (location: string) => {
      headers.set('Location', location);
      headers.set('Cache-Control', 'no-store');
      return new Response(null, { status: 302, headers });
    };
    const params = new URL(request.url).searchParams;
    const code = params.get('code');
    if (params.get('error') || !code) return back(authorizationErrorRedirect(original, 'access_denied'));

    let tokens;
    try {
      tokens = await exchangeCode(env, { code, verifier: data.verifier, redirectUri: googleRedirect }, fetcher, now);
    } catch (error) {
      if (!(error instanceof GoogleError)) throw error;
      return back(authorizationErrorRedirect(original, error.kind === 'unavailable' ? 'temporarily_unavailable' : 'server_error'));
    }
    // Without a refresh token there is nothing for the Worker to keep, and the point of it is lost.
    if (!tokens.refreshToken) return back(authorizationErrorRedirect(original, 'server_error', 'Google did not give a refresh token'));

    const props: FirstProps = { googleRefreshToken: tokens.refreshToken, googleAccessToken: tokens.accessToken, googleExpiresAt: tokens.expiresAt };
    const { redirectTo } = await oauth.completeAuthorization({
      request: original,
      // Nobody's name: a random id, so the Worker never learns who this is. Each sign-in is its own grant.
      userId: randomId(),
      metadata: {},
      scope: [SYNC_SCOPE],
      props,
      // One person's other phone is signed in on another grant, and stays so.
      revokeExistingGrants: false,
    });
    return back(redirectTo);
  }

  const apiHandler = {
    async fetch(request: Request, env: WithHelpers, ctx: { props: AccessProps; auth: { token: string; scope: string[] } }) {
      const { pathname } = new URL(request.url);
      if (!ctx.auth.scope.includes(SYNC_SCOPE)) return json(403, { error: 'insufficient_scope' });

      if (pathname === '/api/drive-token' && request.method === 'GET') {
        return json(200, { accessToken: ctx.props.googleAccessToken, expiresAt: ctx.props.googleExpiresAt });
      }

      if (pathname === '/api/disconnect' && request.method === 'POST') {
        // Google first: an access token ends the whole grant at Google, its refresh token included.
        const atGoogle = await revokeToken(env, ctx.props.googleAccessToken, fetcher);
        const info = await env.OAUTH_PROVIDER.unwrapToken(ctx.auth.token);
        if (info) await env.OAUTH_PROVIDER.revokeGrant(info.grantId, info.userId);
        return json(200, { ok: true, revokedAtGoogle: atGoogle });
      }
      return json(404, { error: 'not_found' });
    },
  };

  /** Renews Google's access token whenever the app renews its own, and ends the grant if Google has ended it. */
  async function tokenExchangeCallback({ grantType, props, env }: { grantType: string; props: unknown; env: SyncEnv }) {
    if (grantType === 'authorization_code') {
      const first = props as FirstProps;
      return {
        accessTokenProps: { googleAccessToken: first.googleAccessToken, googleExpiresAt: first.googleExpiresAt } satisfies AccessProps,
        // The access token is not kept with the grant: only the refresh token has to outlast the hour.
        newProps: { googleRefreshToken: first.googleRefreshToken } satisfies GrantProps,
        accessTokenTTL: accessTtl(first.googleExpiresAt, now()),
      };
    }
    if (grantType !== 'refresh_token') return undefined;
    const kept = props as GrantProps;
    try {
      const renewed = await refreshAccess(env, kept.googleRefreshToken, fetcher, now);
      return {
        accessTokenProps: { googleAccessToken: renewed.accessToken, googleExpiresAt: renewed.expiresAt } satisfies AccessProps,
        newProps: { googleRefreshToken: renewed.refreshToken ?? kept.googleRefreshToken } satisfies GrantProps,
        accessTokenTTL: accessTtl(renewed.expiresAt, now()),
        refreshTokenIdleTTL: IDLE_DAYS * DAY,
      };
    } catch (error) {
      if (!(error instanceof GoogleError)) throw error;
      // The person removed the app from their Google account: this ends the grant, and the app asks them to sign in again.
      if (error.kind === 'revoked') throw new OAuthError('invalid_grant', { description: 'Google access was removed. Sign in again.' });
      // Google is down or busy: the grant is kept and the app tries again later.
      if (error.kind === 'unavailable') throw new OAuthError('temporarily_unavailable', { description: 'Google is not answering. Try again soon.', statusCode: 503, headers: { 'Retry-After': '60' } });
      // A fault in the setup (a wrong client secret): not the person's doing, so their grant is not touched.
      throw new OAuthError('server_error', { description: 'Sync is not set up correctly.', statusCode: 500 });
    }
  }

  const front = {
    async fetch(request: Request, env: WithHelpers) {
      const { pathname } = new URL(request.url);
      // The id the app signs in as. Public: it names the app, and the redirect address is fixed to the app's own.
      if (request.method === 'GET' && pathname === '/auth/client') return json(200, { clientId: await ensureClient(env) });
      if (request.method === 'GET' && pathname === '/authorize') return authorize(request, env);
      if (request.method === 'GET' && pathname === '/auth/google/callback') return callback(request, env);
      return text(404, 'Not found');
    },
  };

  return new OAuthProvider<SyncEnv>({
    apiRoute: '/api/',
    apiHandler: apiHandler as never,
    defaultHandler: front as never,
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    scopesSupported: [SYNC_SCOPE],
    resourceMetadata: { resource: `${origin}/api/`, authorization_servers: [origin] },
    accessTokenTTL: 3600,
    refreshTokenTTL: IDLE_DAYS * DAY,
    refreshTokenIdleTTL: IDLE_DAYS * DAY,
    tokenExchangeCallback: tokenExchangeCallback as never,
    // The app is the only client and is registered by this code: nobody can register another.
    disallowPublicClientRegistration: true,
  });
}
