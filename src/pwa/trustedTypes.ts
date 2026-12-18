// The page enforces Trusted Types (meta tag in index.html, issue #98), so every string that
// reaches an HTML, script or script-URL sink goes through this policy. The app needs exactly one:
// registering the service worker. Anything else is refused, which is the point.
import type {} from 'trusted-types';

export function allowedScriptURL(input: string, base: string): string {
  const url = new URL(input, base);
  if (url.origin === new URL(base).origin && url.pathname === '/sw.js' && !url.search && !url.hash)
    return url.href;
  throw new TypeError(`Trusted Types: script URL refused: ${input}`);
}

export function setTrustedTypesPolicy() {
  window.trustedTypes?.createPolicy('default', {
    createScriptURL: (input: string) => allowedScriptURL(input, window.location.href),
  });
}
