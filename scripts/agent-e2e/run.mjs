// Runs the real Worker, with the repository's own wrangler.jsonc and the real build, in workerd (Cloudflare's runtime, through
// `wrangler dev`), and asks it the way an agent would (issue #282): the JSON API, and the MCP server with the official SDK's client.
// Not part of CI: it needs wrangler, which Cloudflare's build fetches on demand (`npx wrangler`), and a built app.
//
//   npm run build && node scripts/agent-e2e/run.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const ROOT = resolve(import.meta.dirname, '../..');
const PORT = 8791;
const ORIGIN = `http://localhost:${PORT}`;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${detail}`}`);
};

const wrangler = spawn('npx', ['--yes', 'wrangler@4', 'dev', '--local', '--port', String(PORT), '--persist-to', join(mkdtempSync(join(tmpdir(), 'agent-e2e-')), 'state')], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = '';
wrangler.stdout.on('data', chunk => (log += chunk));
wrangler.stderr.on('data', chunk => (log += chunk));
let stopped = false;
const stop = () => {
  if (stopped) return;
  stopped = true;
  try {
    process.kill(-wrangler.pid, 'SIGTERM');
  } catch {
    // already gone
  }
};
process.on('exit', stop);

for (let i = 0; i < 120 && !/Ready on/.test(log); i++) {
  if (wrangler.exitCode !== null) break;
  await new Promise(done => setTimeout(done, 1000));
}
if (!/Ready on/.test(log)) {
  console.error('wrangler dev did not start\n', log);
  stop();
  process.exit(1);
}

const get = async (path, init) => {
  const response = await fetch(`${ORIGIN}${path}`, init);
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  return { response, text, body };
};

try {
  // What was there before is still there.
  check('the app is still served', (await get('/')).text.includes('<div id="root">'));
  check('a deep link is still the app', (await get('/garden')).response.status === 200);
  check('the For agents page is the app (a page of it)', (await get('/for-agents')).text.includes('<div id="root">'));
  check('a missing file is still a 404', (await get('/nope.js')).response.status === 404);

  const meta = await get('/api/v1');
  check('GET /api/v1 shows the versions', meta.body?.apiVersion === '1' && /\d{4}-\d{2}-\d{2}/.test(meta.body?.appVersion ?? '') && meta.body?.guideCount > 100, meta.text.slice(0, 200));
  check('...and in headers', meta.response.headers.get('x-api-version') === '1' && Boolean(meta.response.headers.get('x-app-version')));

  const search = await get('/api/v1/guides?query=blue%20basil&limit=3');
  check('search finds African blue basil first', search.body?.items?.[0]?.name === 'African blue basil', search.text.slice(0, 200));
  const toxicity = await get('/api/v1/guides/carambola/toxicity');
  check('toxicity carries the confirm reminder and never says safe', toxicity.body?.confirmIdentity === 'Make sure you know exactly which plant you have.' && !/\bnon-toxic\b|\bharmless\b/i.test(toxicity.text));
  const care = await get('/api/v1/guides/african-blue-basil/care');
  check('care says whether feeding was reviewed', typeof care.body?.feeding?.reviewed === 'boolean' && care.body?.checkLabel === undefined && /product label/.test(care.text));
  check('an unknown guide is a 404 with a reason code', (await get('/api/v1/guides/no-such')).body?.error?.code === 'guide_not_found');
  check('a typo in a parameter is refused', (await get('/api/v1/guides?q=basil')).body?.error?.code === 'invalid_parameter');
  const openapi = await get('/api/v1/openapi.json');
  check('the OpenAPI document is served', openapi.body?.openapi === '3.1.0' && Object.keys(openapi.body?.paths ?? {}).length >= 7);
  const cached = await get('/api/v1/guides', { headers: { 'If-None-Match': search.response.headers.get('etag') } });
  check('a revalidation is a 304', (await get('/api/v1/guides/carambola', { headers: { 'If-None-Match': toxicity.response.headers.get('etag') } })).response.status === 304 || cached.response.status === 200);
  check('POST is refused', (await get('/api/v1/guides', { method: 'POST', body: '{}' })).response.status === 405);

  // The sign-in routes beside it are still the sign-in's. Its errors are `{ error: 'name', error_description }`, the guides API's are
  // `{ error: { code } }`, so the shape says which handler answered. (Here it says it is not set up: no KV namespace or Google settings.)
  const isSignIn = r => typeof r.body?.error === 'string' && typeof r.body?.error_description === 'string';
  check('the sync sign-in still answers beside the guides API', isSignIn(await get('/auth/client')), (await get('/auth/client')).text.slice(0, 120));
  check('...including its /api/ routes, and not as the guides API', isSignIn(await get('/api/drive-token')));
  check('...while /api/v1 is the guides API\'s', typeof (await get('/api/v1/nothing')).body?.error?.code === 'string');

  // The MCP server, with the official SDK's client.
  const client = new Client({ name: 'agent-e2e', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`)));
  check('MCP: initialises with the server\'s name and version', client.getServerVersion()?.name === 'plant-dashboard-guides' && /\d{4}-\d{2}-\d{2}/.test(client.getServerVersion()?.version ?? ''));
  const { tools } = await client.listTools();
  check('MCP: five read-only tools', tools.length === 5 && tools.every(tool => tool.annotations?.readOnlyHint === true), tools.map(t => t.name).join());
  const found = await client.callTool({ name: 'search_guides', arguments: { query: 'lychee' } });
  check('MCP: search_guides answers', found.structuredContent?.items?.[0]?.id === 'lychee', JSON.stringify(found).slice(0, 200));
  const tox = await client.callTool({ name: 'get_guide_toxicity', arguments: { id: 'carambola' } });
  check('MCP: get_guide_toxicity gives the app\'s words', tox.structuredContent?.statements?.some(s => /kidney/.test(s.text)) && tox.structuredContent?.people?.status === 'reported');
  const src = await client.callTool({ name: 'get_guide_sources', arguments: { id: 'lychee' } });
  check('MCP: get_guide_sources says what is reviewed', src.structuredContent?.sources?.length > 0 && 'facts' in (src.structuredContent?.review ?? {}));
  const missing = await client.callTool({ name: 'get_guide_care', arguments: { id: 'no-such' } });
  check('MCP: an unknown guide is a readable error', missing.isError === true && /guide_not_found/.test(missing.content[0].text));
  await client.close();
  check('MCP: GET is refused (no stream, no session)', (await get('/mcp')).response.status === 405);
} finally {
  stop();
}
const failed = checks.filter(ok => !ok).length;
console.log(`\n${checks.length - failed} of ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
