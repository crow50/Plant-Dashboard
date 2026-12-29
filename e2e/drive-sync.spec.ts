import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { createGarden } from './setup';

// Issue #84: the app's side of Drive sync, in a real browser, under the real headers and service worker, against stand-ins for
// the Worker and for Google's Drive. (The Worker itself is run in workerd by `npm run sync:e2e`.)
interface Drive {
  file: { text: string; version: number } | null;
  requests: string[];
}
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE' };

async function standIns(context: BrowserContext, drive: Drive, options: { workerMissing?: boolean } = {}) {
  if (!options.workerMissing) {
    await context.route('**/auth/client', route => route.fulfill({ json: { clientId: 'test-client' } }));
    await context.route('**/authorize?*', route => {
      const state = new URL(route.request().url()).searchParams.get('state')!;
      // What the Worker and Google do: send the person back to the app with a code.
      return route.fulfill({ status: 302, headers: { Location: `/sync/callback?code=the-code&state=${state}` } });
    });
    await context.route('**/oauth/token', route => route.fulfill({ json: { access_token: `worker-access-${Date.now()}`, refresh_token: 'worker-refresh', expires_in: 3500 } }));
    await context.route('**/api/drive-token', route => route.fulfill({ json: { accessToken: 'google-access-token', expiresAt: Date.now() + 3_500_000 } }));
  }
  await context.route('https://www.googleapis.com/**', async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(request.url());
    drive.requests.push(`${request.method()} ${url.pathname}`);
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers: CORS, json: body });
    if (request.headers()['authorization'] !== 'Bearer google-access-token') return json({ error: 'unauthorized' }, 401);
    if (request.method() === 'GET' && url.pathname === '/drive/v3/files') {
      return json({ files: drive.file ? [{ id: 'f1', version: String(drive.file.version), createdTime: '2026-12-27T00:00:00Z' }] : [] });
    }
    if (request.method() === 'GET' && url.pathname === '/drive/v3/files/f1') {
      return url.searchParams.get('alt') === 'media' ? route.fulfill({ status: 200, headers: CORS, body: drive.file!.text }) : json({ version: String(drive.file!.version) });
    }
    if (request.method() === 'POST' && url.pathname === '/upload/drive/v3/files') {
      const body = request.postData()!;
      drive.file = { text: body.split('\r\n\r\n').slice(2).join('\r\n\r\n').replace(/\r\n--boundary\S*--\r\n$/, ''), version: 1 };
      return json({ id: 'f1', version: '1' });
    }
    if (request.method() === 'PATCH') {
      drive.file = { text: request.postData()!, version: (drive.file?.version ?? 0) + 1 };
      return json({ id: 'f1', version: String(drive.file.version) });
    }
    return json({}, 400);
  });
}

const settings = (page: Page) => page.getByRole('link', { name: 'Settings', exact: true }).click();

test('the Settings card explains sync, and says plainly when the site has no sync set up', async ({ page, context }) => {
  await standIns(context, { file: null, requests: [] }, { workerMissing: true });
  await page.goto('/');
  await createGarden(page);
  await settings(page);
  await expect(page.getByRole('heading', { name: 'Google Drive sync' })).toBeVisible();
  await expect(page.getByText('Syncing happens while the app is open.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page.getByRole('alert')).toContainText("isn't set up on this site yet");
});

test('signing in, the first sync, and getting the Garden back on a fresh phone', async ({ browser }) => {
  const drive: Drive = { file: null, requests: [] };

  // Phone one: sign in, which syncs, which makes the Drive file.
  const one = await browser.newContext();
  await standIns(one, drive);
  const phoneOne = await one.newPage();
  const forbidden: string[] = [];
  phoneOne.on('console', message => /Content Security Policy|violates the following/i.test(message.text()) && forbidden.push(message.text()));
  await phoneOne.goto('/');
  await createGarden(phoneOne);
  await phoneOne.getByRole('link', { name: 'Garden', exact: true }).click();
  await phoneOne.getByRole('link', { name: 'Add Area' }).click();
  await phoneOne.getByLabel('Name').fill('Raised bed');
  await phoneOne.getByRole('button', { name: 'Add Area' }).click();
  await settings(phoneOne);
  await phoneOne.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(phoneOne.getByText(/Last synced/)).toBeVisible({ timeout: 15_000 });
  expect(drive.file, 'the Drive file was made').not.toBeNull();
  const saved = JSON.parse(drive.file!.text);
  expect(saved.format).toBe('plant-dashboard');
  expect(saved.area.map((a: { name: string }) => a.name)).toContain('Raised bed');
  expect(saved.deviceId).toMatch(/\S/);
  // The sign-in left no secret in the address, and the Drive was reached under the app's own security headers.
  expect(phoneOne.url()).not.toContain('code=');
  expect(forbidden, 'the security headers allow what sync does').toEqual([]);
  expect(drive.requests.some(request => request.startsWith('POST /upload/drive/v3/files'))).toBe(true);

  // Phone two: a fresh install restores from the Drive, with no question asked.
  const two = await browser.newContext();
  await standIns(two, drive);
  const phoneTwo = await two.newPage();
  await phoneTwo.goto('/');
  await phoneTwo.getByRole('button', { name: 'Restore from Google Drive' }).click();
  await expect(phoneTwo.getByRole('link', { name: 'Garden', exact: true })).toBeVisible({ timeout: 15_000 });
  await phoneTwo.getByRole('link', { name: 'Garden', exact: true }).click();
  await expect(phoneTwo.getByRole('link', { name: /Raised bed/ })).toBeVisible();

  // An edit on phone two reaches phone one.
  await phoneTwo.getByRole('link', { name: 'Add Area' }).click();
  await phoneTwo.getByLabel('Name').fill('From phone two');
  await phoneTwo.getByRole('button', { name: 'Add Area' }).click();
  await settings(phoneTwo);
  await phoneTwo.getByRole('button', { name: 'Sync now' }).click();
  await expect.poll(() => (drive.file ? JSON.parse(drive.file.text).area.map((a: { name: string }) => a.name) : [])).toContain('From phone two');
  await settings(phoneOne);
  await phoneOne.getByRole('button', { name: 'Sync now' }).click();
  await phoneOne.getByRole('link', { name: 'Garden', exact: true }).click();
  await expect(phoneOne.getByRole('link', { name: /From phone two/ })).toBeVisible({ timeout: 15_000 });

  // Disconnecting stops it, and keeps the Garden.
  await settings(phoneOne);
  await phoneOne.route('**/api/disconnect', route => route.fulfill({ json: { ok: true, revokedAtGoogle: true } }));
  await phoneOne.getByRole('button', { name: 'Disconnect' }).click();
  await phoneOne.getByRole('button', { name: 'Disconnect' }).first().click();
  await expect(phoneOne.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await phoneOne.getByRole('link', { name: 'Garden', exact: true }).click();
  await expect(phoneOne.getByRole('link', { name: /Raised bed/ })).toBeVisible();
  await one.close();
  await two.close();
});

test('a sign-in that was cancelled at Google says so, and changes nothing', async ({ page, context }) => {
  await standIns(context, { file: null, requests: [] });
  await context.unroute('**/authorize?*');
  await context.route('**/authorize?*', route => {
    const state = new URL(route.request().url()).searchParams.get('state')!;
    return route.fulfill({ status: 302, headers: { Location: `/sync/callback?error=access_denied&state=${state}` } });
  });
  await page.goto('/');
  await createGarden(page);
  await settings(page);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page.getByRole('alert')).toContainText('Sign-in was cancelled. Nothing was changed.');
  await page.getByRole('button', { name: 'Back to the app' }).click();
  await settings(page);
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
});
