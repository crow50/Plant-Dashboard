import { expect, test } from '@playwright/test';
import { hourly } from './setup';

// Issue #80: a cold night puts Plants at risk on Today; Got it hides that night.
function iso(offset: number) {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('a cold night warns about a Plant with a cold limit, and Got it hides it', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', route =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        hourly: hourly(n => (n === 0 ? 20 : undefined)),
        daily: {
          time: [0, 1, 2].map(iso),
          precipitation_sum: [0, 0, 0],
          precipitation_probability_max: [0, 0, 0],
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
  await page.getByLabel('Search Plant Guides').fill('banana');
  await page.getByRole('button', { name: /banana/i }).first().click();
  await page.getByRole('button', { name: 'Add Plant' }).click();

  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const banner = page.getByRole('region', { name: 'Cold alert' });
  await expect(banner).toContainText('Cold danger tonight: low 20°F. 1 Plant at risk.');
  await banner.getByRole('button', { name: /Cold danger/ }).click();
  await expect(banner).toContainText('Back bed');
  await expect(banner).toContainText('is damaged below about');
  await expect(banner).toContainText('Check your own thermometer.');

  await banner.getByRole('button', { name: 'Got it' }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Cold alert' })).toHaveCount(0);
});
