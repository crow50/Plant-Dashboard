// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { forwardEnvelope, isOurEnvelope, MAX_BYTES, parseDsn, type Env } from './envelope';
import worker from '../worker';

const DSN = 'https://abc123@glitchtip.example/7';
const ours = parseDsn(DSN)!;

/** The shape the browser SDK posts: header, item header, event. */
function envelope(options: { dsn?: string; type?: string; payload?: string; extra?: string } = {}) {
  const lines = [
    JSON.stringify({ event_id: 'e1', dsn: options.dsn ?? DSN, sent_at: '2026-12-19T00:00:00Z' }),
    JSON.stringify({ type: options.type ?? 'event' }),
    options.payload ?? JSON.stringify({ exception: { values: [{ type: 'Error', value: '' }] } }),
  ];
  return lines.join('\n') + (options.extra ?? '');
}

function post(body: string, init: RequestInit = {}) {
  return new Request('https://plants.example/telemetry/envelope', { method: 'POST', body, ...init });
}

const env = (dsn: string | null = DSN): Env => ({
  ASSETS: { fetch: async () => new Response('asset') },
  GLITCHTIP_DSN: dsn ?? undefined,
});

describe('parseDsn', () => {
  it('reads the key, project and origin', () => {
    expect(ours).toEqual({ key: 'abc123', projectId: '7', origin: 'https://glitchtip.example' });
  });
  it.each([undefined, '', 'nope', 'http://k@h/1', 'https://h/1', 'https://k@h/x', 'https://k@h/'])(
    'refuses %s',
    value => expect(parseDsn(value)).toBeNull(),
  );
});

describe('isOurEnvelope', () => {
  it('accepts one event for our project, with or without a trailing newline', () => {
    expect(isOurEnvelope(envelope(), ours)).toBe(true);
    expect(isOurEnvelope(envelope({ extra: '\n' }), ours)).toBe(true);
  });
  it('ignores the host in the envelope: the app need not know the tracker address', () => {
    expect(isOurEnvelope(envelope({ dsn: 'https://abc123@elsewhere.invalid/7' }), ours)).toBe(true);
  });
  it.each([
    ['another project', envelope({ dsn: 'https://abc123@glitchtip.example/8' })],
    ['another key', envelope({ dsn: 'https://zzz@glitchtip.example/7' })],
    ['no dsn', envelope({ dsn: 'x' })],
    ['a session', envelope({ type: 'session' })],
    ['an attachment', envelope({ type: 'attachment' })],
    ['a second item', envelope({ extra: '\n{"type":"event"}\n{}' })],
    ['a payload that is not JSON', envelope({ payload: 'not json' })],
    ['a payload that is an array', envelope({ payload: '[]' })],
    ['an empty body', ''],
  ])('refuses %s', (_name, text) => expect(isOurEnvelope(text, ours)).toBe(false));
});

describe('forwardEnvelope', () => {
  it('forwards a good envelope to the project in the secret, and nothing about the request', async () => {
    const send = vi.fn(async () => new Response(null, { status: 200 }));
    const body = envelope();
    const response = await forwardEnvelope(
      post(body, { headers: { 'CF-Connecting-IP': '203.0.113.9', 'User-Agent': 'Phone/1', Cookie: 'a=b' } }),
      env(),
      send as unknown as typeof fetch,
    );

    expect(response.status).toBe(204);
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://glitchtip.example/api/7/envelope/?sentry_key=abc123&sentry_version=7');
    expect(init.body).toBe(body);
    expect(init.headers).toEqual({ 'Content-Type': 'application/x-sentry-envelope' });
    expect(init.redirect).toBe('manual'); // never follow a redirect: a 3xx is not ok, so it answers 502
  });

  it('is off, answering 404, until the secret is set', async () => {
    const send = vi.fn();
    expect((await forwardEnvelope(post(envelope()), env(null), send)).status).toBe(404);
    expect((await forwardEnvelope(post(envelope()), env('junk'), send)).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });

  it('takes POST only', async () => {
    const send = vi.fn();
    const get = new Request('https://plants.example/telemetry/envelope');
    expect((await forwardEnvelope(get, env(), send)).status).toBe(405);
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a body over the limit, declared or not', async () => {
    const send = vi.fn();
    const big = envelope({ payload: JSON.stringify({ pad: 'x'.repeat(MAX_BYTES) }) });
    expect((await forwardEnvelope(post(big), env(), send)).status).toBe(413);
    const lying = post(big, { headers: { 'Content-Length': String(MAX_BYTES + 1) } });
    expect((await forwardEnvelope(lying, env(), send)).status).toBe(413);
    expect(send).not.toHaveBeenCalled();
  });

  it('says 400 to anything that is not our event, without calling the tracker', async () => {
    const send = vi.fn();
    expect((await forwardEnvelope(post(envelope({ type: 'session' })), env(), send)).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('answers 502 when the tracker fails or cannot be reached', async () => {
    const down = vi.fn(async () => new Response(null, { status: 500 }));
    const refused = await forwardEnvelope(post(envelope()), env(), down as unknown as typeof fetch);
    expect(refused.status).toBe(502);
    expect(refused.headers.get('X-Upstream')).toBe('500');
    const dead = vi.fn(async () => { throw new TypeError('network'); });
    const lost = await forwardEnvelope(post(envelope()), env(), dead as unknown as typeof fetch);
    expect(lost.status).toBe(502);
    expect(lost.headers.get('X-Upstream')).toBe('unreachable');
  });

  it('never caches or sniffs what it answers', async () => {
    const response = await forwardEnvelope(post('x'), env());
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});

describe('the Worker', () => {
  it('hands every other path to the static assets', async () => {
    const response = await worker.fetch(new Request('https://plants.example/garden'), env());
    expect(await response.text()).toBe('asset');
  });
  it('takes the tunnel path itself', async () => {
    const response = await worker.fetch(new Request('https://plants.example/telemetry/envelope'), env());
    expect(response.status).toBe(405);
  });
});
