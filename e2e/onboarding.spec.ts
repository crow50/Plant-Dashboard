import { test, expect } from '@playwright/test';

// Issue #68. The zone service is stood in for, so the test fetches nothing from elsewhere.
test('a ZIP code gives the zone, and the ticked starter Areas make the Garden', async ({ page }) => {
  await page.route('https://phzmapi.org/**', route =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { zone: '9a', coordinates: { lat: '29.653195', lon: '-82.3244' } },
    }),
  );
  await page.goto('/');
  await page.getByLabel('Garden name').fill('Back Forty');
  await page.getByLabel('ZIP code (US)').fill('32601');
  await page.getByLabel('ZIP code (US)').press('Enter');
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('9a');
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByRole('radio', { name: 'Raised beds and a yard' }).check();
  await page.getByRole('checkbox', { name: /Patio pots/ }).uncheck();
  await page.getByRole('button', { name: 'Create Garden' }).click();

  await expect(page.getByRole('heading', { name: 'Back Forty' })).toBeVisible();
  await expect(page.getByText('Hardiness Zone 9a')).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Kitchen windowsill|Herb bed|Raised beds|Fruit trees/ }),
  ).toHaveCount(4);
  await expect(page.getByText('Patio pots')).toHaveCount(0);

  await page.getByRole('button', { name: 'Not now' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Back Forty' })).toBeVisible();
  await expect(page.getByText('Back up your Garden')).toHaveCount(0);
});
