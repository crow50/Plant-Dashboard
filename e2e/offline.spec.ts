import { test, expect } from '@playwright/test';

test('opens offline at a deep link, fetching nothing from elsewhere', async ({
  page,
  context,
  baseURL,
}) => {
  const elsewhere: string[] = [];
  page.on('request', request => {
    if (!request.url().startsWith(baseURL!)) elsewhere.push(request.url());
  });
  const garden = page.getByRole('heading', { name: 'My Garden' });

  await page.goto('/');
  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await page.getByRole('button', { name: 'Create Garden' }).click();
  await expect(garden).toBeVisible();
  // An active service worker has finished precaching.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

  await context.setOffline(true);
  await page.goto('/garden');

  await expect(garden).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText([
    'Today',
    'Garden',
    'Shed',
    'Settings',
  ]);
  const inter = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(f => f.family.includes('Inter') && f.status === 'loaded');
  });
  expect(inter).toBe(true);
  expect(elsewhere).toEqual([]);
});
