// Without the fallback a deep link does not open offline, and nothing else in the build would say so.
import { readFileSync } from 'node:fs';

const worker = readFileSync('dist/sw.js', 'utf8');
// What `navigateFallback: 'index.html'` compiles to.
if (!/NavigationRoute\(\w+\.createHandlerBoundToURL\("index\.html"\)/.test(worker)) {
  console.error('dist/sw.js has no navigateFallback to index.html');
  process.exit(1);
}

// The public guides API and MCP server are the Worker's (issue #282). If the service worker answered a page navigation to them
// with the app shell, opening /api/v1/guides in a browser would show the app, not the data.
const deny = worker.match(/denylist:\s*(\[[^\]]*\])/)?.[1] ?? '';
for (const path of ['/api/v1/guides', '/api/v1/openapi.json', '/mcp']) {
  const denied = [...deny.matchAll(/\/((?:\\.|[^/])+)\//g)].some(([, pattern]) => new RegExp(pattern).test(path));
  if (!denied) {
    console.error(`dist/sw.js would answer ${path} with the app shell: it is not in navigateFallbackDenylist`);
    process.exit(1);
  }
}
