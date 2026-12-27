import { test, expect, type Page } from '@playwright/test';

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

// phzmapi.org's whole table, as the phone fetches it. Orlando's ZIP is the nearest to the test position.
const zipTable = { zipcodes: { '32801': { zone: '9b', coordinates: { lat: 28.54, lon: -81.38 } }, '10001': { zone: '7b', coordinates: { lat: 40.75, lon: -73.99 } } } };
const zoneTable = (page: Page, mode: 'works' | 'down') =>
  page.route('https://phzmapi.org/**', route =>
    mode === 'down'
      ? route.abort()
      : route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: zipTable }),
  );

test('typed coordinates stand in when the phone gives no location', async ({ page }) => {
  await zoneTable(page, 'down');
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_, refused) =>
      refused!({ code: 1 } as GeolocationPositionError);
  });
  await page.goto('/');
  await page.getByRole('button', { name: "Use my phone's location" }).click();
  await page.getByLabel('Latitude', { exact: true }).fill('29.653195');
  await expect(page.getByRole('radio', { name: 'West' })).toBeChecked();
  await page.getByLabel('Longitude', { exact: true }).fill('82.3244');
  await page.getByLabel('Longitude', { exact: true }).press('Enter');
  await expect(page.getByText('Coordinates set: 29.65° N, 82.32° W.')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText("Couldn't reach the zone service");
  await page.getByLabel('State').selectOption('Florida');
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('9b');
});

test('each setup step, and the Garden after it, starts at the top', async ({ page }) => {
  // Shorter than the pages, or the browser clamps the old position to 0 by itself. A phone does not:
  // its min-h-screen pages are taller than the window while the toolbar shows.
  await page.setViewportSize({ width: 384, height: 280 });
  const scrolled = () => page.evaluate(() => window.scrollY);
  await page.goto('/');
  await page.getByLabel('Hardiness Zone').selectOption('9a');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.poll(scrolled).toBe(0);

  await page.getByRole('radio', { name: 'Food forest or homestead' }).check();
  await page.getByRole('button', { name: 'Create Garden' }).click();

  await expect(page.getByRole('heading', { name: 'My Garden' })).toBeVisible();
  expect(await scrolled()).toBe(0);
});

// Issue #275: the phone's location gives the zone, with no state to pick; the zone stays the owner's to change.
test('a location from the phone fills in the zone, and nothing about it is sent', async ({ page, context }) => {
  const asked: string[] = [];
  page.on('request', request => request.url().includes('phzmapi.org') && asked.push(request.url()));
  await zoneTable(page, 'works');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 28.5383, longitude: -81.3792 });
  await page.goto('/');
  await page.getByRole('button', { name: "Use my phone's location" }).click();
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('9b');
  await expect(page.getByText("Zone 9b, worked out from this phone's location. The nearest ZIP code is 32801.")).toBeVisible();
  await expect(page.getByLabel('State')).toHaveCount(0);
  expect(asked, 'only the whole table is asked for: no position leaves the phone').toEqual(['https://phzmapi.org/all.json']);
  // Still the owner's to change.
  await page.getByLabel('Hardiness Zone').selectOption('8b');
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('8b');
  await expect(page.getByText(/worked out from/)).toHaveCount(0);
});

// Issue #187: the phone's location is acknowledged, and the State picker says why it is there. Now only when the zone cannot be had.
test('when the zone cannot be had, the location is acknowledged and the state is asked for', async ({ page, context }) => {
  await zoneTable(page, 'down');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 28.5383, longitude: -81.3792 });
  await page.goto('/');
  await page.getByRole('button', { name: "Use my phone's location" }).click();
  await expect(page.getByRole('alert')).toContainText("Couldn't reach the zone service to find your zone. Choose your state below and the zone is guessed from it.");
  await expect(page.getByText("Got this phone's location.")).toBeVisible();
  await page.getByLabel('State').selectOption('Florida');
  await expect(page.getByLabel('Hardiness Zone')).toHaveValue('9b');
  await expect(page.getByText('A rough guess for Florida.')).toBeVisible();
  await expect(page.getByText("Got this phone's location.")).toHaveCount(0);
});

// Issue #186: the backup strip's two targets are as tall as a thumb.
test('the backup strip has 44 px targets', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  for (const target of [page.getByRole('link', { name: 'Back up your Garden' }), page.getByRole('button', { name: 'Not now' })]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});
