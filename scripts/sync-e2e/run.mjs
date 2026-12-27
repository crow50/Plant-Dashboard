// Runs the real Worker in workerd (Cloudflare's runtime, through `wrangler dev`) against a stand-in for Google, and
// drives the whole Drive sign-in over real HTTP (issue #84). Not part of CI: it needs wrangler, which Cloudflare's
// build fetches on demand (`npx wrangler`), and a built app (`npm run build`).
//
//   npm run build && node scripts/sync-e2e/run.mjs
//
// What it cannot show is Google itself: a real Google client, a real consent screen, a real phone.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';

const ROOT = resolve(import.meta.dirname, '../..');
const WORKER_PORT = 8787;
const GOOGLE_PORT = 8788;
const ORIGIN = `http://localhost:${WORKER_PORT}`;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` ${detail}`}`);
};
const b64 = bytes => Buffer.from(bytes).toString('base64url');

// --- A stand-in for Google ---
const google = { refresh: 'ok', calls: [], counter: 0 };
const googleServer = createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${GOOGLE_PORT}`);
  let body = '';
  req.on('data', chunk => (body += chunk));
  req.on('end', () => {
    const form = new URLSearchParams(body);
    google.calls.push({ path: url.pathname, form });
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    if (url.pathname === '/auth') {
      // The person consents at once: back to the Worker with a code.
      const back = new URL(url.searchParams.get('redirect_uri'));
      back.searchParams.set('code', 'google-code');
      back.searchParams.set('state', url.searchParams.get('state'));
      res.writeHead(302, { Location: back.toString() });
      return res.end();
    }
    if (url.pathname === '/revoke') return json(200, {});
    if (form.get('grant_type') === 'authorization_code') return json(200, { access_token: 'g-access-0', refresh_token: 'g-refresh-SECRET', expires_in: 3599 });
    if (google.refresh === 'revoked') return json(400, { error: 'invalid_grant' });
    google.counter += 1;
    return json(200, { access_token: `g-access-${google.counter}`, expires_in: 3599 });
  });
});
await new Promise(done => googleServer.listen(GOOGLE_PORT, done));

// --- The Worker, in workerd ---
const dir = mkdtempSync(join(tmpdir(), 'sync-e2e-'));
const config = join(dir, 'wrangler.jsonc');
writeFileSync(
  config,
  JSON.stringify({
    name: 'sync-e2e',
    main: join(ROOT, 'src/worker.ts'),
    compatibility_date: '2024-05-04',
    assets: { directory: join(ROOT, 'dist'), binding: 'ASSETS', run_worker_first: ['/telemetry/*', '/authorize', '/auth/*', '/oauth/*', '/api/*', '/*.*'], not_found_handling: 'single-page-application' },
    kv_namespaces: [{ binding: 'OAUTH_KV', id: 'local' }],
    vars: { APP_ORIGIN: ORIGIN, GOOGLE_CLIENT_ID: 'test-client-id', GOOGLE_CLIENT_SECRET: 'test-client-secret', GOOGLE_TEST_ORIGIN: `http://localhost:${GOOGLE_PORT}` },
  }),
);
const wrangler = spawn('npx', ['--yes', 'wrangler@4', 'dev', '--config', config, '--local', '--port', String(WORKER_PORT), '--persist-to', join(dir, 'state')], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = '';
wrangler.stdout.on('data', chunk => (log += chunk));
wrangler.stderr.on('data', chunk => (log += chunk));
// `npx` starts wrangler, which starts workerd: all of them are stopped, by the group they were started in.
let stopped = false;
const stop = () => {
  if (stopped) return;
  stopped = true;
  try {
    process.kill(-wrangler.pid, 'SIGTERM');
  } catch {
    // already gone
  }
  googleServer.close();
};
process.on('exit', stop);

for (let i = 0; i < 120; i++) {
  if (/Ready on/.test(log)) break;
  if (wrangler.exitCode !== null) {
    console.error(log);
    process.exit(1);
  }
  await new Promise(done => setTimeout(done, 1000));
}
if (!/Ready on/.test(log)) {
  console.error('wrangler dev did not start\n', log);
  process.exit(1);
}

// --- The app's side of the sign-in ---
const get = (path, init = {}) => fetch(`${ORIGIN}${path}`, { redirect: 'manual', ...init });
const cookiesOf = response => response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const form = values => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(values) });

try {
  // Nothing else on the site changed.
  const home = await get('/');
  check('the app is still served', home.status === 200 && (await home.text()).includes('<div id="root">'));
  check('a missing file is still a 404', (await get('/nope.js')).status === 404);
  check('a deep link is still the app', (await get('/garden')).status === 200);

  const { clientId } = await (await get('/auth/client')).json();
  check('the Worker registers the app and gives its id', typeof clientId === 'string' && clientId.length > 8);

  const verifier = b64(randomBytes(32));
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const authorize = await get(`/authorize?${new URLSearchParams({ client_id: clientId, redirect_uri: `${ORIGIN}/sync/callback`, response_type: 'code', scope: 'sync', state: 'app-state', code_challenge: challenge, code_challenge_method: 'S256' })}`);
  check('/authorize sends the person to Google', authorize.status === 302 && authorize.headers.get('location').startsWith(`http://localhost:${GOOGLE_PORT}/auth`));
  const toGoogle = new URL(authorize.headers.get('location'));
  check('...for the app-data folder only, offline', toGoogle.searchParams.get('scope') === 'https://www.googleapis.com/auth/drive.appdata' && toGoogle.searchParams.get('access_type') === 'offline');
  check('...with no client secret in the address', !toGoogle.toString().includes('test-client-secret'));

  const atGoogle = await fetch(toGoogle, { redirect: 'manual' });
  const callback = await get(`${new URL(atGoogle.headers.get('location')).pathname}${new URL(atGoogle.headers.get('location')).search}`, { headers: { Cookie: cookiesOf(authorize) } });
  const toApp = new URL(callback.headers.get('location'));
  check('Google sends the person back; the Worker sends them on to the app with a code', callback.status === 302 && toApp.pathname === '/sync/callback' && toApp.searchParams.get('state') === 'app-state' && toApp.searchParams.has('code'), callback.headers.get('location'));
  check('the code was exchanged with the secret and a verifier', google.calls.some(c => c.path === '/token' && c.form.get('client_secret') === 'test-client-secret' && c.form.get('code_verifier')));

  const issued = await (await get('/oauth/token', form({ grant_type: 'authorization_code', code: toApp.searchParams.get('code'), code_verifier: verifier, client_id: clientId, redirect_uri: `${ORIGIN}/sync/callback` }))).json();
  check('the app is given a token pair', Boolean(issued.access_token && issued.refresh_token), JSON.stringify(issued));
  check('...with no Google token in it', !JSON.stringify(issued).includes('g-refresh') && !JSON.stringify(issued).includes('g-access'));

  const drive = await get('/api/drive-token', { headers: { Authorization: `Bearer ${issued.access_token}` } });
  const driveBody = await drive.json();
  check('the Google access token is handed out for the Drive', driveBody.accessToken === 'g-access-0' && !JSON.stringify(driveBody).includes('g-refresh'), JSON.stringify(driveBody));
  check('...never cached', drive.headers.get('cache-control') === 'no-store');
  check('no Worker token, no Google token', (await get('/api/drive-token')).status === 401);

  const renewed = await (await get('/oauth/token', form({ grant_type: 'refresh_token', refresh_token: issued.refresh_token, client_id: clientId }))).json();
  const driveAgain = await (await get('/api/drive-token', { headers: { Authorization: `Bearer ${renewed.access_token}` } })).json();
  check('renewing the app token renews Google\'s, with no tap', driveAgain.accessToken === 'g-access-1', JSON.stringify(driveAgain));
  check('...sending the refresh token and the secret to Google', google.calls.at(-1).form.get('refresh_token') === 'g-refresh-SECRET' && google.calls.at(-1).form.get('client_secret') === 'test-client-secret');

  google.refresh = 'revoked';
  const refused = await (await get('/oauth/token', form({ grant_type: 'refresh_token', refresh_token: renewed.refresh_token, client_id: clientId }))).json();
  check('when Google says the app was removed, the app is told invalid_grant', refused.error === 'invalid_grant', JSON.stringify(refused));
  google.refresh = 'ok';
  const after = await (await get('/oauth/token', form({ grant_type: 'refresh_token', refresh_token: renewed.refresh_token, client_id: clientId }))).json();
  check('...and the grant stays ended', after.error === 'invalid_grant');

  // A second sign-in, then Disconnect.
  const second = async () => {
    const v = b64(randomBytes(32));
    const a = await get(`/authorize?${new URLSearchParams({ client_id: clientId, redirect_uri: `${ORIGIN}/sync/callback`, response_type: 'code', scope: 'sync', state: 's2', code_challenge: createHash('sha256').update(v).digest('base64url'), code_challenge_method: 'S256' })}`);
    const g = await fetch(a.headers.get('location'), { redirect: 'manual' });
    const loc = new URL(g.headers.get('location'));
    const c = await get(`${loc.pathname}${loc.search}`, { headers: { Cookie: cookiesOf(a) } });
    const code = new URL(c.headers.get('location')).searchParams.get('code');
    return (await get('/oauth/token', form({ grant_type: 'authorization_code', code, code_verifier: v, client_id: clientId, redirect_uri: `${ORIGIN}/sync/callback` }))).json();
  };
  const phone = await second();
  const gone = await (await get('/api/disconnect', { method: 'POST', headers: { Authorization: `Bearer ${phone.access_token}` } })).json();
  check('Disconnect revokes at Google and ends the grant', gone.ok === true && gone.revokedAtGoogle === true && google.calls.some(c => c.path === '/revoke'), JSON.stringify(gone));
  const dead = await (await get('/oauth/token', form({ grant_type: 'refresh_token', refresh_token: phone.refresh_token, client_id: clientId }))).json();
  check('...and the tokens stop working', dead.error === 'invalid_grant');

  const evil = await get(`/authorize?${new URLSearchParams({ client_id: clientId, redirect_uri: 'https://evil.example/cb', response_type: 'code', scope: 'sync', state: 's', code_challenge: challenge, code_challenge_method: 'S256' })}`);
  check('no code is ever sent to another address', evil.status === 400 && !(evil.headers.get('location') ?? '').includes('evil.example'));
} finally {
  stop();
}
const failed = checks.filter(ok => !ok).length;
console.log(`\n${checks.length - failed} of ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
