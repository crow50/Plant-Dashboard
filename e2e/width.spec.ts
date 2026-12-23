import { test, expect, type Page } from '@playwright/test';

// Issue #119: the installed app must not be pinch-zoomed out below normal size.

// Compared with the device's width, not innerWidth: on a phone profile the layout viewport grows
// to fit anything too wide, so scrollWidth would still equal innerWidth.
async function expectNoWiderThanViewport(page: Page, heading: string) {
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `width of "${heading}"`).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test('the viewport stops zooming out, but not zooming in', async ({ page }) => {
  await page.goto('/');
  const viewport = page.locator('meta[name="viewport"]');
  await expect(viewport).toHaveAttribute('content', /\bminimum-scale=1\b/);
  await expect(viewport).not.toHaveAttribute('content', /maximum-scale|user-scalable/);
});

test('no screen is wider than the viewport', async ({ page }) => {
  const click = (role: 'button' | 'link', name: string) =>
    page.getByRole(role, { name, exact: true }).click();

  await page.goto('/');
  await expectNoWiderThanViewport(page, 'Set up your Garden');
  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await click('button', 'Next');
  await expectNoWiderThanViewport(page, 'What are you growing?');
  await page.getByRole('radio', { name: 'Food forest or homestead' }).check();
  await expectNoWiderThanViewport(page, 'What are you growing?');
  await click('button', 'Create Garden');
  await expectNoWiderThanViewport(page, 'My Garden');
  await click('button', 'Edit');
  await expectNoWiderThanViewport(page, 'Edit your Garden');
  await click('button', 'Cancel');

  await click('link', 'Add Area');
  await expectNoWiderThanViewport(page, 'New Area');
  await page.getByLabel('Name').fill('Back bed');
  await click('button', 'Add Area');
  await expectNoWiderThanViewport(page, 'Back bed');
  await click('link', 'Edit');
  await expectNoWiderThanViewport(page, 'Edit Area');

  await click('link', 'Today');
  await expectNoWiderThanViewport(page, 'Today');
  await click('link', 'Settings');
  await expectNoWiderThanViewport(page, 'Settings');

  await click('link', 'Shed');
  await expectNoWiderThanViewport(page, 'Shed');
  await click('link', 'Add Supply');
  await expectNoWiderThanViewport(page, 'New Supply');
  await page.getByLabel('Name').fill('Fish emulsion');
  await page.getByLabel('Quantity').fill('2');
  await click('button', 'Add to Shed');
  await expectNoWiderThanViewport(page, 'Fish emulsion');
  for (const panel of ['Restock', 'Stocktake', 'Change unit', 'Delete']) {
    await click('button', panel);
    await expectNoWiderThanViewport(page, 'Fish emulsion');
  }
  await click('link', 'Edit');
  await expectNoWiderThanViewport(page, 'Edit Supply');
});

test('the update and storage screens are no wider than the viewport', async ({ page, context }) => {
  // A database from a newer version of the app.
  await page.goto('/favicon.ico');
  await page.evaluate(
    () =>
      new Promise<void>(resolve => {
        const request = indexedDB.open('plant-dashboard', 1000);
        request.onsuccess = () => {
          request.result.close();
          resolve();
        };
      }),
  );
  await page.goto('/');
  await expectNoWiderThanViewport(page, 'Update required');

  const broken = await context.newPage();
  await broken.addInitScript(() => {
    indexedDB.open = () => {
      throw new Error('no storage');
    };
  });
  await broken.goto('/');
  await expectNoWiderThanViewport(broken, 'Storage unavailable');
});
