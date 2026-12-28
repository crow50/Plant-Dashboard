import { describe, expect, it } from 'vitest';
import config from '../../wrangler.jsonc?raw';

// A Garden is stored under the address it was made at, so dropping one would strand it (issue #84).
describe('the addresses the app is served at', () => {
  const settings = JSON.parse(config.replace(/^\s*\/\/.*$/gm, '')) as Record<string, unknown>;

  it('serves the new address', () => {
    expect(settings.routes).toEqual([{ pattern: 'plants.ernestbaker.me', custom_domain: true }]);
  });

  it('keeps the old address and previews on', () => {
    expect(settings.workers_dev).toBe(true);
    expect(settings.preview_urls).toBe(true);
  });

  it('runs the Worker for the telemetry route, the sync sign-in, the guides API and MCP server, and anything that looks like a file (issues #188, #84, #282)', () => {
    const assets = settings.assets as { run_worker_first: string[]; not_found_handling: string };
    expect(assets.run_worker_first).toEqual(['/telemetry/*', '/authorize', '/auth/*', '/oauth/*', '/api/*', '/mcp', '/*.*']);
    // The app's own pages still come from the single-page fallback.
    expect(assets.not_found_handling).toBe('single-page-application');
  });
});

// A KV binding with no real namespace id fails the deploy of the whole site, so it is added only with the id (issue #84).
describe('the sync store binding', () => {
  const settings = JSON.parse(config.replace(/^\s*\/\/.*$/gm, '')) as { kv_namespaces?: { binding: string; id: string }[] };

  it('is either absent, or has a real namespace id: never a placeholder', () => {
    for (const namespace of settings.kv_namespaces ?? []) {
      expect(namespace.binding).toBe('OAUTH_KV');
      expect(namespace.id).toMatch(/^[0-9a-f]{32}$/);
    }
  });

  it('is described in the file, so the next step is there to read', () => {
    expect(config).toContain('OAUTH_KV');
    expect(config).toContain('kv namespace create');
  });
});
