import { test, expect, type Page } from '@playwright/test';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, request, type Server } from 'node:http';
import { preview, type PreviewServer } from 'vite';
import { createGarden } from './setup';

// Issue #120. A server of its own, on a copy of the build, so the test can "deploy" to it.
let dir: string;
let server: PreviewServer;
// A thin proxy in front of it, so a test can make the phone's network stall (a radio waking from sleep).
let proxy: Server;
let stallWorker = false;
const PROXY = 'http://localhost:4181/';

test.beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'plant-dashboard-update-'));
  await cp('dist', dir, { recursive: true });
  server = await preview({ build: { outDir: dir }, preview: { port: 4180 } });
  proxy = createServer((req, res) => {
    if (stallWorker && req.url?.startsWith('/sw.js')) return; // never answered
    const upstream = request({ host: 'localhost', port: 4180, path: req.url, method: req.method, headers: req.headers }, answer => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    });
    upstream.on('error', () => res.destroy());
    req.pipe(upstream);
  }).listen(4181);
});

test.afterAll(async () => {
  proxy.closeAllConnections();
  proxy.close();
  await server.close();
  await rm(dir, { recursive: true, force: true });
});

test('an open app brought back finds a new version, and Settings names its own', async ({
  page,
}) => {
  await page.goto(server.resolvedUrls!.local[0]);
  await createGarden(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText(/^Version \d{4}-\d{2}-\d{2}/)).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const banner = page.getByRole('status').filter({ hasText: 'Update ready' });
  await expect(banner).toBeHidden();

  await appendFile(join(dir, 'sw.js'), '\n// a newer build\n');
  // What Android fires on resume; no page is loaded.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  await expect(banner).toBeVisible();
});


// EJ, 2026-12-27: on his installed app "the Reload button does nothing" and the app has to be force stopped. The tap first
// asked the network for the newest worker, even with a new version already waiting, so a stalled connection (a phone
// resumed from recent apps) left the tap with no effect and no sign of work.
async function newVersionWaiting(page: Page) {
  await page.goto(PROXY);
  await createGarden(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await appendFile(join(dir, 'sw.js'), `\n// a newer build, ${Math.random()}\n`);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const banner = page.getByRole('status').filter({ hasText: /Update ready|Updating/ });
  await expect(banner).toBeVisible();
  return banner;
}

/** True once the page has been replaced by a fresh load (the marker is gone). */
const reloaded = (page: Page) =>
  expect
    .poll(async () => page.evaluate(() => (window as unknown as { beforeReload?: boolean }).beforeReload).catch(() => undefined), { timeout: 10_000 })
    .toBeUndefined();

test.describe('tapping Reload', () => {
  test.afterEach(() => {
    stallWorker = false;
  });

  test('switches to the new version and reloads the page', async ({ page }) => {
    const banner = await newVersionWaiting(page);
    await page.evaluate(() => ((window as unknown as { beforeReload: boolean }).beforeReload = true));
    await banner.getByRole('button').click();
    await reloaded(page);
    // The new version is the one running: nothing waits, and the bar does not come back.
    await page.getByRole('link', { name: 'Garden', exact: true }).waitFor();
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting ?? null)).toBeNull();
    await page.waitForTimeout(1500);
    await expect(page.getByRole('status').filter({ hasText: /Update ready|Updating/ })).toBeHidden();
  });

  test('still works when the network stalls, because a waiting version needs no network', async ({ page }) => {
    const banner = await newVersionWaiting(page);
    stallWorker = true; // from here on, asking the server for the worker file never gets an answer
    await page.evaluate(() => ((window as unknown as { beforeReload: boolean }).beforeReload = true));
    await banner.getByRole('button').click();
    await reloaded(page);
    await page.getByRole('link', { name: 'Garden', exact: true }).waitFor();
  });
});
