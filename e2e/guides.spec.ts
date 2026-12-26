import { expect, test } from '@playwright/test';
import { createGarden } from './setup';

// Issue #221: every built-in guide can be browsed and read on its own, without making a Plant.
test('browse the guides, read one, and come back to the same place', async ({ page }) => {
  await page.goto('/');
  await createGarden(page);
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Browse the built-in guides' }).click();
  await expect(page).toHaveTitle('Plant Guides · Plant Dashboard');

  // Searched rather than filtered by sign-off, so that signing guides off never changes this test.
  await page.getByLabel('Search by name, use or layer').fill('herb');
  const list = page.getByRole('list', { name: 'Plant Guides' });
  await expect(list.getByRole('link', { name: /^Blueberry/ })).toHaveCount(0);
  await list.getByRole('link').last().scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => document.documentElement.scrollTop);
  expect(before).toBeGreaterThan(0);
  await list.getByRole('link').last().click();

  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Sources' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.getByRole('link', { name: 'Back to Plant Guides' }).click();
  await expect(page.getByLabel('Search by name, use or layer')).toHaveValue('herb');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollTop)).toBe(before);

  // A guide's own address works from a cold start, a fungus included.
  await page.goto('/guides/wine-cap');
  await expect(page.getByRole('region', { name: 'Facts' })).toContainText('Fungus');
});
