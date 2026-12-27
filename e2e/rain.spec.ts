import { expect, test } from '@playwright/test';
import { hourly } from './setup';

// Issue #79: the rain offer from a stood-in Open-Meteo, counted as watering, undone.
function iso(offset: number) {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('rain that fell can be counted as watering, undone, and dismissed for good', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', route =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        hourly: hourly(() => undefined),
        daily: {
          time: [-2, -1, 0, 1].map(iso),
          precipitation_sum: [0, 0.6, 0, 0.1],
          precipitation_probability_max: [0, 100, 10, 70],
        },
      },
    }),
  );
  await page.route('https://phzmapi.org/**', route =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { zone: '9a', coordinates: { lat: '29.653195', lon: '-82.3244' } },
    }),
  );
  await page.goto('/');
  await page.getByLabel('ZIP code (US)').fill('32601');
  await page.getByLabel('ZIP code (US)').press('Enter');
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('9a');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'A few pots or a windowsill' }).check();
  await page.getByRole('checkbox', { name: /Kitchen windowsill/ }).uncheck();
  await page.getByRole('button', { name: 'Create Garden' }).click();

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  await page.getByRole('button', { name: /Blueberry/ }).click();
  await page.getByRole('button', { name: 'Add Plant' }).click();

  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.getByText(/About 0.6 in of rain fell yesterday/)).toBeVisible();
  await expect(page.getByText('Rain likely tomorrow (70%).')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Weather by Open-Meteo.com' })).toBeVisible();

  await page.getByRole('button', { name: 'Count rain as watering' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Counted rain as watering for 1 Plant' })).toBeVisible();
  await expect(page.getByText(/About 0.6 in of rain/)).toHaveCount(0);

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  // Undone, so the day is offered again.
  await expect(page.getByText(/About 0.6 in of rain fell yesterday/)).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.reload();
  // Dismissed, so it stays gone.
  await expect(page.getByText(/About 0.6 in of rain/)).toHaveCount(0);
});
