import { expect, test } from '@playwright/test';

// Issue #77: feeding draws the Shed down, with a preview, a shortfall note and an exact undo.
test('feeding draws the Shed down, shows a shortfall, and Undo gives it back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();

  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await page.getByLabel('Name').fill('Feather meal');
  await page.getByLabel('Quantity').fill('1');
  await page.getByRole('button', { name: 'Add to Shed' }).click();
  await expect(page.getByTestId('stock')).toHaveText('1 lb');

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  await page.getByRole('button', { name: /Blueberry/ }).click();
  await page.getByRole('button', { name: 'Add Plant' }).click();

  await page.getByRole('button', { name: 'Log care' }).click();
  await page.getByRole('radio', { name: 'Fed' }).click();
  await page.getByLabel('Supply').selectOption({ label: 'Feather meal (1 lb)' });
  await page.getByLabel('Amount').fill('8');
  await page.getByLabel('Unit', { exact: true }).selectOption('oz');
  await expect(page.getByText('Takes 0.5 lb. 0.5 lb left.')).toBeVisible();
  await page.getByRole('button', { name: 'Log it' }).click();
  await expect(page.getByText('Drew 8 oz from Feather meal')).toBeVisible();

  await page.getByRole('button', { name: 'Log care' }).click();
  await page.getByRole('radio', { name: 'Fed' }).click();
  await page.getByLabel('Supply').selectOption({ label: 'Feather meal (0.5 lb)' });
  // The last unit used (oz) is remembered for this Supply.
  await expect(page.getByLabel('Unit', { exact: true })).toHaveValue('oz');
  await page.getByLabel('Unit', { exact: true }).selectOption('lb');
  await page.getByLabel('Amount').fill('1');
  await expect(page.getByText(/Only 0.5 lb in the Shed, so 0.5 lb short/)).toBeVisible();
  await page.getByRole('button', { name: 'Log it' }).click();
  await expect(page.getByText('The Shed was 0.5 short.')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('The Shed was 0.5 short.')).toHaveCount(0);

  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: /Feather meal/ }).click();
  await expect(page.getByTestId('stock')).toHaveText('0 lb');
  await expect(page.getByText('restock', { exact: true })).toBeVisible();

  // Undo both entries: everything comes back.
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: /Back bed/ }).click();
  await page.getByRole('link', { name: /Blueberry/ }).click();
  await page.getByRole('button', { name: /Remove the fed entry/ }).first().click();
  await page.getByRole('button', { name: /Remove the fed entry/ }).first().click();
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: /Feather meal/ }).click();
  await expect(page.getByTestId('stock')).toHaveText('1 lb');
});

test('a whole Area always asks: each Plant, or the whole bed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await page.getByLabel('Name').fill('Compost');
  await page.getByLabel('Quantity').fill('10');
  await page.getByRole('button', { name: 'Add to Shed' }).click();

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  for (const [guide, name] of [['blueberry', 'Bluey'], ['basil', 'Basil pot']] as const) {
    await page.getByRole('link', { name: 'Add a Plant' }).click();
    await page.getByLabel('Search Plant Guides').fill(guide);
    await page.getByRole('button', { name: new RegExp(guide, 'i') }).first().click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Add Plant' }).click();
    await page.getByRole('link', { name: /Back bed/ }).click();
  }

  await page.getByRole('button', { name: 'Log care for the whole Area' }).click();
  await page.getByRole('radio', { name: 'Amended the soil' }).click();
  await page.getByLabel('Supply').selectOption({ label: 'Compost (10 lb)' });
  await page.getByLabel('Amount', { exact: false }).first().fill('2');
  await expect(page.getByRole('button', { name: 'Log it' })).toBeDisabled();
  await page.getByRole('radio', { name: /for the whole Area/ }).check();
  await expect(page.getByText('Takes 2 lb. 8 lb left.')).toBeVisible();
  await page.getByRole('radio', { name: /for each of the 2 Plants/ }).check();
  await expect(page.getByText('Takes 4 lb. 6 lb left.')).toBeVisible();
  await page.getByRole('button', { name: 'Log it' }).click();

  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: /Compost/ }).click();
  await expect(page.getByTestId('stock')).toHaveText('6 lb');
});
