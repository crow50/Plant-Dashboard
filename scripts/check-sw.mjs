// Without the fallback a deep link does not open offline, and nothing else in the build would say so.
import { readFileSync } from 'node:fs';

const worker = readFileSync('dist/sw.js', 'utf8');
// What `navigateFallback: 'index.html'` compiles to.
if (!/NavigationRoute\(\w+\.createHandlerBoundToURL\("index\.html"\)/.test(worker)) {
  console.error('dist/sw.js has no navigateFallback to index.html');
  process.exit(1);
}

// The sync sign-in is navigations to the Worker (issue #84). If the service worker answered them with the app shell,
// signing in would silently do nothing on a phone.
const deny = worker.match(/denylist:\s*(\[[^\]]*\])/)?.[1] ?? '';
for (const path of ['/authorize', '/auth/google/callback', '/oauth/token', '/api/drive-token']) {
  const denied = [...deny.matchAll(/\/((?:\\.|[^/])+)\//g)].some(([, pattern]) => new RegExp(pattern).test(path));
  if (!denied) {
    console.error(`dist/sw.js would answer ${path} with the app shell: it is not in navigateFallbackDenylist`);
    process.exit(1);
  }
}
for (const path of ['/sync/callback', '/settings', '/garden']) {
  const denied = [...deny.matchAll(/\/((?:\\.|[^/])+)\//g)].some(([, pattern]) => new RegExp(pattern).test(path));
  if (denied) {
    console.error(`dist/sw.js would not open ${path} offline: it is in navigateFallbackDenylist`);
    process.exit(1);
  }
}
