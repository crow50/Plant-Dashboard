import { describe, expect, it } from 'vitest';
import { allowedScriptURL } from './trustedTypes';

const base = 'https://plant-dashboard.example.workers.dev/garden';

describe('allowedScriptURL', () => {
  it('lets the service worker through', () => {
    expect(allowedScriptURL('/sw.js', base)).toBe('https://plant-dashboard.example.workers.dev/sw.js');
  });

  it.each([
    'https://evil.example/sw.js',
    '//evil.example/sw.js',
    '/assets/index.js',
    '/sw.js?x=1',
    '/sw.js#x',
    'data:text/javascript,alert(1)',
    'javascript:alert(1)',
  ])('refuses %s', input => {
    expect(() => allowedScriptURL(input, base)).toThrow(TypeError);
  });
});
