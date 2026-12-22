import { test, expect } from '@playwright/test';

// Issue #136. The warning is long, so it has the full width and its buttons sit under it.
test('the backup warning is not squeezed beside its buttons', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Shed' }).click();
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await page.getByLabel('Name').fill('Fish emulsion');
  await page.getByLabel('Quantity').fill('2');
  await page.getByRole('button', { name: 'Add to Shed' }).click();
  await page.getByRole('link', { name: 'Today' }).click();

  const banner = page.getByRole('status').filter({ hasText: 'Not backed up yet' });
  const message = (await banner.locator('p').boundingBox())!;
  const button = (await banner.getByRole('button', { name: 'Export' }).boundingBox())!;
  expect(button.y).toBeGreaterThanOrEqual(message.y + message.height);
  expect(message.width).toBeGreaterThan((await banner.boundingBox())!.width * 0.8);
});
