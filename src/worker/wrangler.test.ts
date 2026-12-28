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

  it('runs the Worker for the telemetry route, the guides API and MCP server, and anything that looks like a file (issues #188, #282)', () => {
    const assets = settings.assets as { run_worker_first: string[]; not_found_handling: string };
    expect(assets.run_worker_first).toEqual(['/telemetry/*', '/api/*', '/mcp', '/*.*']);
    // The app's own pages still come from the single-page fallback.
    expect(assets.not_found_handling).toBe('single-page-application');
  });
});
