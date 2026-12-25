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

test('typed coordinates stand in when the phone gives no location', async ({ page }) => {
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

// Issue #187: the phone's location is acknowledged, and the State picker says why it is there.
test('a location from the phone is acknowledged and asks for the state', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 28.5383, longitude: -81.3792 });
  await page.goto('/');
  await page.getByRole('button', { name: "Use my phone's location" }).click();
  await expect(page.getByText("Got this phone's location. Choose your state and the zone is guessed from it.")).toBeVisible();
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
