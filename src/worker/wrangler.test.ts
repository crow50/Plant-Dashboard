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
});
