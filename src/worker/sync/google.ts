// Talking to Google for the sync sign-in (issue #84): the Worker is the OAuth client, and keeps the refresh token.
// Every call takes the fetch to use, so a test can answer for Google.

/** The app-data folder only: files this app makes, which no other app and no other part of the Drive can see. */
export const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export interface Endpoints {
  auth: string;
  token: string;
  revoke: string;
}

const GOOGLE: Endpoints = {
  auth: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  revoke: 'https://oauth2.googleapis.com/revoke',
};

export const endpoints = (env: { GOOGLE_TEST_ORIGIN?: string }): Endpoints =>
  env.GOOGLE_TEST_ORIGIN
    ? { auth: `${env.GOOGLE_TEST_ORIGIN}/auth`, token: `${env.GOOGLE_TEST_ORIGIN}/token`, revoke: `${env.GOOGLE_TEST_ORIGIN}/revoke` }
    : GOOGLE;

interface Creds {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_TEST_ORIGIN?: string;
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface Tokens {
  accessToken: string;
  /** Google sends one at the first sign-in, and sometimes again when it rotates one. */
  refreshToken?: string;
  /** When the access token ends, as epoch milliseconds. */
  expiresAt: number;
}

/**
 * `revoked`: Google says the grant is gone for good (the person removed the app from their Google account).
 * `unavailable`: Google is down, rate limiting, or not reached: try again, and keep the grant.
 * `rejected`: anything else, such as a wrong client secret. A fault in the setup, never the person's doing.
 */
export class GoogleError extends Error {
  constructor(
    readonly kind: 'revoked' | 'unavailable' | 'rejected',
    message: string,
  ) {
    super(message);
  }
}

export function authorizeUrl(env: Creds, { redirectUri, state, challenge }: { redirectUri: string; state: string; challenge: string }) {
  const url = new URL(endpoints(env).auth);
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPE,
    // A refresh token comes only with these two. Consent is asked once per sign-in.
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  return url.toString();
}

async function tokenRequest(env: Creds, params: Record<string, string>, fetcher: Fetcher, now: () => number): Promise<Tokens> {
  let response: Response;
  try {
    response = await fetcher(endpoints(env).token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...params, client_id: env.GOOGLE_CLIENT_ID ?? '', client_secret: env.GOOGLE_CLIENT_SECRET ?? '' }),
    });
  } catch {
    throw new GoogleError('unavailable', 'Google could not be reached');
  }
  if (response.status === 429 || response.status >= 500) throw new GoogleError('unavailable', `Google answered ${response.status}`);
  const body = (await response.json().catch(() => ({}))) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; error?: unknown };
  if (!response.ok) {
    // Only this one means the grant is over. The messages say nothing of the tokens or the secret.
    if (body.error === 'invalid_grant') throw new GoogleError('revoked', 'Google no longer honours this grant');
    throw new GoogleError('rejected', `Google refused the request (${typeof body.error === 'string' ? body.error : response.status})`);
  }
  if (typeof body.access_token !== 'string' || typeof body.expires_in !== 'number') {
    throw new GoogleError('rejected', 'Google sent an answer without an access token');
  }
  return {
    accessToken: body.access_token,
    refreshToken: typeof body.refresh_token === 'string' ? body.refresh_token : undefined,
    expiresAt: now() + body.expires_in * 1000,
  };
}

export async function exchangeCode(
  env: Creds,
  { code, verifier, redirectUri }: { code: string; verifier: string; redirectUri: string },
  fetcher: Fetcher = fetch,
  now: () => number = Date.now,
) {
  try {
    return await tokenRequest(env, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirectUri }, fetcher, now);
  } catch (error) {
    // A code Google refuses is just refused: there is no grant yet for it to have ended.
    if (error instanceof GoogleError && error.kind === 'revoked') throw new GoogleError('rejected', 'Google refused the sign-in code');
    throw error;
  }
}

export const refreshAccess = (env: Creds, refreshToken: string, fetcher: Fetcher = fetch, now: () => number = Date.now) =>
  tokenRequest(env, { grant_type: 'refresh_token', refresh_token: refreshToken }, fetcher, now);

/** Asks Google to end the grant (an access token will do: its refresh token goes with it). True if Google took it. */
export async function revokeToken(env: Creds, token: string, fetcher: Fetcher = fetch): Promise<boolean> {
  try {
    const response = await fetcher(endpoints(env).revoke, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
