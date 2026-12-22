// The only server code in this app: it forwards an opted-in error report to the error tracker.
//
// The browser SDK posts to this site's own `/telemetry/envelope` (its `tunnel` option). That keeps
// the CSP at `connect-src 'self'`, keeps the tracker's address out of the app, and lets this code
// refuse anything that is not one small error event for our project. It forwards nothing about the
// request (no IP address, user agent, cookie or referrer), and the upstream address comes from
// the `GLITCHTIP_DSN` secret, never from the request.

export const TUNNEL_PATH = '/telemetry/envelope';

/** An error event with a stack is a few KB. Anything near this is not one. */
export const MAX_BYTES = 32 * 1024;

const UPSTREAM_TIMEOUT_MS = 5000;

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** The project's DSN, `https://<key>@<host>/<project id>`. Set with `wrangler secret put`; absent means off. */
  GLITCHTIP_DSN?: string;
}

interface Dsn {
  key: string;
  projectId: string;
  origin: string;
}

export function parseDsn(value: unknown): Dsn | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    const projectId = url.pathname.replace(/^\//, '');
    if (url.protocol !== 'https:' || !url.username || !/^\d+$/.test(projectId)) return null;
    return { key: url.username, projectId, origin: url.origin };
  } catch {
    return null;
  }
}

function reply(status: number, upstream?: string): Response {
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  // Why a 502 happened, for whoever sets this up: the tracker's status code or "unreachable", never a body or URL.
  if (upstream) headers['X-Upstream'] = upstream;
  return new Response(null, { status, headers });
}

function json(line: string | undefined): Record<string, unknown> | null {
  if (line === undefined) return null;
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * True for exactly one `event` item addressed to our project and nothing else: no attachments,
 * sessions, client reports, profiles or second item.
 */
export function isOurEnvelope(text: string, ours: Dsn): boolean {
  const [headerLine, itemLine, payloadLine, ...rest] = text.split('\n');
  if (rest.some(line => line !== '')) return false;
  const header = json(headerLine);
  const sent = parseDsn(header?.dsn);
  if (!sent || sent.key !== ours.key || sent.projectId !== ours.projectId) return false;
  if (json(itemLine)?.type !== 'event') return false;
  return json(payloadLine) !== null;
}

export async function forwardEnvelope(
  request: Request,
  env: Env,
  send: typeof fetch = fetch,
): Promise<Response> {
  const ours = parseDsn(env.GLITCHTIP_DSN);
  if (!ours) return reply(404);
  if (request.method !== 'POST') return reply(405);

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) return reply(413);
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BYTES) return reply(413);
  if (!isOurEnvelope(text, ours)) return reply(400);

  let upstream: Response;
  try {
    upstream = await send(
      `${ours.origin}/api/${ours.projectId}/envelope/?sentry_key=${ours.key}&sentry_version=7`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-sentry-envelope' },
        body: text,
        redirect: 'manual',
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      },
    );
  } catch {
    return reply(502, 'unreachable');
  }
  return upstream.ok ? reply(204) : reply(502, String(upstream.status));
}
