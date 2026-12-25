import { expect, test } from '@playwright/test';

// Issue #81: record dated soil tests on an Area; the Area shows the latest and the history.
test('add, edit and delete soil tests, and a child Area shows its parent\'s', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Raised beds');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await expect(page.getByText(/No soil tests yet/)).toBeVisible();

  await page.getByRole('link', { name: 'Add a soil test' }).click();
  await page.getByRole('button', { name: 'Save soil test' }).click();
  await expect(page.getByRole('alert')).toContainText('at least one reading');
  await page.getByLabel('Date tested').fill('2026-01-15');
  await page.getByLabel('pH', { exact: true }).fill('5.8');
  await page.getByLabel('Nitrogen (ppm)').fill('12');
  await page.getByRole('button', { name: 'Save soil test' }).click();

  const latest = page.getByRole('region', { name: 'Latest soil test' });
  await expect(latest).toContainText('Home kit');
  await expect(latest).toContainText('5.8');
  await expect(latest).toContainText('12 ppm');

  // Labs report pH to two decimals; the field must take them, not ask for the nearest tenth.
  await page.getByRole('link', { name: 'Add a soil test' }).click();
  await page.getByLabel('pH', { exact: true }).fill('6.35');
  await page.getByRole('button', { name: 'Save soil test' }).click();
  await expect(latest).toContainText('6.35');
  await page.getByRole('link', { name: 'Edit or delete this test' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: /Yes, delete the test/ }).click();

  // A newer lab test becomes the latest; the older one moves to history.
  await page.getByRole('link', { name: 'Add a soil test' }).click();
  await page.getByLabel('Lab', { exact: true }).check();
  await page.getByLabel('Lab name (optional)').fill('County lab');
  await page.getByLabel('pH', { exact: true }).fill('6.4');
  await page.getByLabel('Texture').fill('Sandy loam');
  await page.getByRole('button', { name: 'Save soil test' }).click();
  await expect(latest).toContainText('Lab: County lab');
  await expect(latest).toContainText('6.4');
  await expect(page.getByRole('heading', { name: 'Earlier tests' })).toBeVisible();
  await expect(page.getByRole('link', { name: /pH 5.8/ })).toBeVisible();

  // Edit the older test, then delete it.
  await page.getByRole('link', { name: /pH 5.8/ }).click();
  await page.getByLabel('pH', { exact: true }).fill('5.9');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: /pH 5.9/ })).toBeVisible();
  await page.getByRole('link', { name: /pH 5.9/ }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: /Yes, delete the test/ }).click();
  await expect(page.getByRole('heading', { name: 'Earlier tests' })).toHaveCount(0);

  // An Area inside inherits the parent's latest test.
  await page.getByRole('link', { name: 'Add an Area inside' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Bed 1');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await expect(page.getByRole('region', { name: 'Latest, from Raised beds' })).toContainText('6.4');
});
