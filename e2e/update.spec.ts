import { test, expect } from '@playwright/test';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview, type PreviewServer } from 'vite';

// Issue #120. A server of its own, on a copy of the build, so the test can "deploy" to it.
let dir: string;
let server: PreviewServer;

test.beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'plant-dashboard-update-'));
  await cp('dist', dir, { recursive: true });
  server = await preview({ build: { outDir: dir }, preview: { port: 4180 } });
});

test.afterAll(async () => {
  await server.close();
  await rm(dir, { recursive: true, force: true });
});

test('an open app brought back finds a new version, and Settings names its own', async ({
  page,
}) => {
  await page.goto(server.resolvedUrls!.local[0]);
  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await page.getByRole('button', { name: 'Create Garden' }).click();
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
