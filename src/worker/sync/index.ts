// Which requests are the sync sign-in's (issue #84), and the guard that keeps the rest of the site untouched.
// Everything else (the pages, the telemetry route) never reaches the OAuth library, so a missing setting here
// cannot break the app.
import { createSyncProvider } from './provider';
import type { Ctx, SyncEnv } from './env';

/** Where the app is served, and so where Google sends the person back to. Sign-in is tied to this one address. */
export const APP_ORIGIN = 'https://plants.ernestbaker.me';

const EXACT = new Set(['/authorize', '/auth/client', '/auth/google/callback', '/oauth/token']);
// /api/v1 is the public guides API's (issue #282), handled before this: the sign-in never claims it.
const GUIDES_API = /^\/api\/v1(\/|$)/;
export const isSyncPath = (pathname: string) => EXACT.has(pathname) || (pathname.startsWith('/api/') && !GUIDES_API.test(pathname));

const configured = (env: SyncEnv) => Boolean(env.OAUTH_KV && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

const reply = (status: number, error: string, description: string) =>
  new Response(JSON.stringify({ error, error_description: description }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });

const providers = new Map<string, ReturnType<typeof createSyncProvider>>();

/** The response for a sync request, or null when the request is not one. */
export async function handleSync(request: Request, env: SyncEnv & { APP_ORIGIN?: string }, ctx: Ctx): Promise<Response | null> {
  const url = new URL(request.url);
  if (!isSyncPath(url.pathname)) return null;
  const origin = env.APP_ORIGIN ?? APP_ORIGIN;
  // Google's redirect address, and the tokens' audience, are one address. The old workers.dev address is not it.
  if (url.origin !== origin) return reply(404, 'not_found', `Sync works at ${origin}.`);
  if (!configured(env)) return reply(503, 'sync_not_set_up', 'Sync is not set up yet.');
  let provider = providers.get(origin);
  if (!provider) providers.set(origin, (provider = createSyncProvider(origin)));
  return provider.fetch(request, env as never, ctx as never);
}
