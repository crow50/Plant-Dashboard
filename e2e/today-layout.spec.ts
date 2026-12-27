import { expect, test } from '@playwright/test';
import { hourly } from './setup';

// Issues #179, #180: on a phone (384 x 693, the test phone), with the backup banner, a cold alert and a rain offer all showing, the
// first Plant of the walk is on screen without scrolling. The rain offer stays above the walk (it is asked
// before watering); the quiet notes (rain likely, the credit) wait below it.
const iso = (offset: number) => {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// The test phone's size: a 6.8-inch Samsung shows 384 x 693 CSS pixels.
test.use({ viewport: { width: 384, height: 693 } });

test('the walk opens on a small screen with every banner showing', async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', route =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        hourly: hourly(n => (n === 0 ? 20 : n === 1 ? 25 : undefined)),
        daily: {
          time: [-2, -1, 0, 1].map(iso),
          precipitation_sum: [0, 0.6, 0, 0.1],
          precipitation_probability_max: [0, 100, 10, 70],
        },
      },
    }),
  );
  await page.route('https://phzmapi.org/**', route =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { zone: '9a', coordinates: { lat: '29.65', lon: '-82.32' } } }),
  );
  await page.goto('/');
  await page.getByLabel('ZIP code (US)').fill('32601');
  await page.getByLabel('ZIP code (US)').press('Enter');
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('9a');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'A few pots or a windowsill' }).check();
  await page.getByRole('checkbox', { name: /Kitchen windowsill/ }).uncheck();
  await page.getByRole('checkbox', { name: /Patio pots/ }).uncheck();
  await page.getByRole('button', { name: 'Create Garden' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('banana');
  await page.getByRole('button', { name: /banana/i }).first().click();
  await page.getByLabel('Name').fill('Nana');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await page.getByRole('link', { name: 'Today', exact: true }).click();

  await expect(page.getByRole('region', { name: 'Cold alert' })).toBeVisible();
  await expect(page.getByText(/Not backed up yet/)).toBeVisible();
  const nav = (await page.locator('nav').last().boundingBox())!;
  const row = (await page.getByRole('button', { name: /Nana/ }).boundingBox())!;
  expect(row.y + row.height, 'the first Plant is above the bottom bar').toBeLessThanOrEqual(nav.y);

  // The rain offer is above the walk; the quiet notes are below it.
  const rain = (await page.getByRole('region', { name: /^Rain / }).boundingBox())!;
  expect(rain.y + rain.height).toBeLessThanOrEqual(row.y);
  await page.getByRole('link', { name: 'Weather by Open-Meteo.com' }).scrollIntoViewIfNeeded();
  const credit = (await page.getByRole('link', { name: 'Weather by Open-Meteo.com' }).boundingBox())!;
  const rainLikely = (await page.getByText('Rain likely tomorrow (70%).').boundingBox())!;
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(credit.y + scrolled).toBeGreaterThan(row.y + row.height + scrolled - scrolled);
  expect(rainLikely.y).toBeLessThan(credit.y);
});

test('the zone prompt waits below the walk', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).click();
  await page.getByLabel('Name').fill('Basil');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const row = (await page.getByRole('button', { name: /Basil/ }).boundingBox())!;
  const ask = (await page.getByText('Your Garden has no Hardiness Zone yet.').boundingBox())!;
  expect(ask.y).toBeGreaterThan(row.y);
  await page.getByRole('link', { name: 'Set your zone' }).click();
  await expect(page.getByRole('heading', { name: 'Edit your Garden' })).toBeVisible();
});
