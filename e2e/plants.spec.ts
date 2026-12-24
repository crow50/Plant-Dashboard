import { expect, test } from '@playwright/test';

// Issue #72: add a Plant from a guide, see it, change its Stage, remove it.
test('add a Plant from a guide to an Area, then manage it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await expect(page.getByRole('heading', { name: 'Back bed' })).toBeVisible();

  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('blue');
  await page.getByRole('button', { name: /Blueberry/ }).click();
  await expect(page.getByText('Tasks it starts with')).toBeVisible();
  await expect(page.getByLabel('Area')).toHaveValue(/.+/);
  await page.getByLabel('Name').fill('Bluey');
  await page.getByRole('button', { name: 'Add Plant' }).click();

  await expect(page.getByRole('heading', { name: 'Bluey' })).toBeVisible();
  await expect(page.getByText('Coming up')).toBeVisible();
  await expect(page.getByText('Due today')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Toxicity' })).toBeVisible();

  await page.getByLabel('Stage').selectOption('dormant');
  await expect(page.getByLabel('Stage')).toHaveValue('dormant');
  await page.reload();
  await expect(page.getByLabel('Stage')).toHaveValue('dormant');

  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Bluey' }).click();
  await expect(page.getByText(/^Removed [A-Z][a-z]{2} \d/)).toBeVisible();
  await expect(page.getByText('Coming up')).toHaveCount(0);

  await page.getByRole('link', { name: /Back bed/ }).click();
  await expect(page.getByText('Bluey')).toBeVisible();
  await page.getByRole('link', { name: 'Bluey' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Bluey' }).click();
  await expect(page.getByText('No Plants here yet.')).toBeVisible();
});
