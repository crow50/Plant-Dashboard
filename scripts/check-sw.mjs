// Without the fallback a deep link does not open offline, and nothing else in the build would say so.
import { readFileSync } from 'node:fs';

const worker = readFileSync('dist/sw.js', 'utf8');
// What `navigateFallback: 'index.html'` compiles to.
if (!/NavigationRoute\(\w+\.createHandlerBoundToURL\("index\.html"\)/.test(worker)) {
  console.error('dist/sw.js has no navigateFallback to index.html');
  process.exit(1);
}
