import { describe, expect, it } from 'vitest';
import worker from '../../worker';
import { FakeKv } from '../../test/fakeKv';
import { isSyncPath } from './index';

const assets = { fetch: async () => new Response('<html>app</html>', { headers: { 'Content-Type': 'text/html' } }) };
const call = (path: string, env: object, origin = 'https://plants.ernestbaker.me') =>
  worker.fetch(new Request(`${origin}${path}`), { ASSETS: assets, ...env } as never);
const ready = { OAUTH_KV: new FakeKv(), GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };

describe('which paths are the sign-in\'s', () => {
  it('names the sign-in routes and the API, and nothing the app or telemetry uses', () => {
    for (const path of ['/authorize', '/auth/client', '/auth/google/callback', '/oauth/token', '/api/drive-token', '/api/disconnect']) {
      expect(isSyncPath(path), path).toBe(true);
    }
    for (const path of ['/', '/garden', '/settings', '/sync/callback', '/for-agents', '/telemetry/envelope', '/assets/index.js', '/guides/lychee', '/mcp', '/api/v1', '/api/v1/guides', '/api/v1/openapi.json']) {
      expect(isSyncPath(path), path).toBe(false);
    }
  });
});

describe('the Worker with and without sync set up', () => {
  it('leaves every other request exactly as it was, even with no sync setting at all', async () => {
    const response = await call('/garden', {});
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<html>app</html>');
  });

  it('says sync is not set up, plainly, while a setting is missing, and never touches the library', async () => {
    for (const env of [{}, { OAUTH_KV: new FakeKv() }, { OAUTH_KV: new FakeKv(), GOOGLE_CLIENT_ID: 'id' }, { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }]) {
      const response = await call('/auth/client', env);
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ error: 'sync_not_set_up' });
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
  });

  it('works at the app\'s address once set up', async () => {
    const response = await call('/auth/client', ready);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ clientId: expect.any(String) });
  });

  it('is not offered at the old workers.dev address, which Google does not send people back to', async () => {
    const response = await call('/auth/client', ready, 'https://plant-dashboard.baker5792.workers.dev');
    expect(response.status).toBe(404);
  });

  it('can be pointed at another address for a local run', async () => {
    const response = await call('/auth/client', { ...ready, APP_ORIGIN: 'http://localhost:8787' }, 'http://localhost:8787');
    expect(response.status).toBe(200);
  });
});
