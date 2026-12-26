import { describe, expect, it } from 'vitest';
import { looksLikeFile, serveAsset } from './assets';
import type { Env } from './envelope';

const html = () => new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
const file = (type: string) => () => new Response('body', { status: 200, headers: { 'Content-Type': type, 'X-From': 'assets' } });

const serve = (path: string, asset: () => Response, method = 'GET') =>
  serveAsset(new Request(`https://plants.example${path}`, { method }), { ASSETS: { fetch: async () => asset() } } as Env);

describe('what looks like a file', () => {
  it.each(['/robots.txt', '/assets/nope.js', '/.env', '/.git/config', '/.well-known/security.txt', '/a/b/c.d', '/package.json'])('%s does', path =>
    expect(looksLikeFile(path)).toBe(true));
  it.each(['/', '/garden', '/garden/areas/0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d', '/plants/new', '/shed/abc/edit', '/settings'])('%s does not', path =>
    expect(looksLikeFile(path)).toBe(false));
});

describe('serving a path', () => {
  it('passes a real file through untouched, headers and all', async () => {
    const response = await serve('/assets/index-abc.js', file('text/javascript'));
    expect(response.status).toBe(200);
    expect(response.headers.get('X-From')).toBe('assets');
    expect(await response.text()).toBe('body');
  });

  it('passes a page route through, so a deep link still opens the app', async () => {
    for (const path of ['/', '/garden', '/garden/areas/abc/soil/new']) {
      const response = await serve(path, html);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('<!doctype html>');
    }
  });

  it('answers 404, not the app, for a file that is not there', async () => {
    for (const path of ['/robots.txt', '/assets/nope.js', '/.env', '/.git/config', '/.well-known/security.txt', '/package.json', '/src/main.tsx']) {
      if (!looksLikeFile(path)) continue;
      const response = await serve(path, html);
      expect(response.status, path).toBe(404);
      expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect(await response.text()).toBe('Not found\n');
    }
  });

  it('answers a HEAD for a missing file with no body', async () => {
    const response = await serve('/robots.txt', html, 'HEAD');
    expect(response.status).toBe(404);
    expect(response.body).toBeNull();
  });

  it('leaves a redirect or an error from the platform alone', async () => {
    const redirect = await serve('/index.html', () => new Response(null, { status: 307, headers: { Location: '/' } }));
    expect(redirect.status).toBe(307);
    const error = await serve('/assets/x.js', () => new Response('no', { status: 500, headers: { 'Content-Type': 'text/html' } }));
    expect(error.status).toBe(500);
  });

  it('answers 404 for anything under /telemetry that is not the envelope route', async () => {
    expect((await serve('/telemetry/other', html)).status).toBe(404);
    expect((await serve('/telemetry/', html)).status).toBe(404);
  });
});
