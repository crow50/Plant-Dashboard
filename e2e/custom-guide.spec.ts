import { expect, test } from '@playwright/test';

// Issue #158: a guide of your own, a copy of a built-in one, a Plant from it, and what archive and delete allow.
test('make a guide, add a Plant from it, copy a built-in guide, archive and delete', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();

  // Make one from nothing.
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('gooseberry');
  await expect(page.getByText('No Plant Guide matches that')).toBeVisible();
  await page.getByRole('link', { name: 'Make my own Plant Guide' }).click();
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('alert')).toContainText('name');
  await page.getByLabel('Name', { exact: true }).fill('Gooseberry');
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('alert')).toContainText('annual, biennial or perennial');
  await page.getByLabel('Lifecycle').selectOption('perennial');
  await page.getByLabel('Lowest safe temperature (°F)').fill('10');
  await page.getByLabel('Days between water Tasks').fill('4');
  await page.getByLabel('Days between inspect Tasks').fill('0');
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('alert')).toContainText('whole number');
  await page.getByLabel('Days between inspect Tasks').fill('');
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('heading', { name: 'Gooseberry' })).toBeVisible();
  await expect(page.getByText('Your own Plant Guide')).toBeVisible();

  // Add a Plant from it.
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Area').selectOption({ label: 'Back bed' });
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByRole('heading', { name: 'Gooseberry' })).toBeVisible();
  await expect(page.getByText('Water every 4 days').first()).toBeVisible();
  await expect(page.getByText('Facts: Your own guide.')).toBeVisible();
  await expect(page.getByText('Due today')).toBeVisible();

  // It is in the picker, marked Yours.
  await page.getByRole('link', { name: /Back bed/ }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('goose');
  await expect(page.getByRole('button', { name: /Gooseberry Yours/ })).toBeVisible();

  // Copy a built-in guide.
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  await page.getByRole('button', { name: /Blueberry/ }).click();
  await page.getByRole('link', { name: 'Copy this guide to change it' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Blueberry (mine)');
  await expect(page.getByLabel('Days between water Tasks')).toHaveValue('3');
  await page.getByLabel('Name', { exact: true }).fill('Rabbiteye blueberry');
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByText(/Copied from Blueberry, revision/)).toBeVisible();
  // No Plant uses the copy, so it can be deleted. The Gooseberry has a Plant, so it cannot.
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete Rabbiteye blueberry' }).click();
  await expect(page.getByRole('heading', { name: 'My Plant Guides' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rabbiteye blueberry' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Gooseberry' }).click();
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await expect(page.getByText(/can only be archived/)).toBeVisible();
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByText(/archived: hidden when adding a Plant/)).toBeVisible();

  // Archived: gone from the picker, but its Plant still works.
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: /Back bed/ }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('goose');
  await expect(page.getByRole('button', { name: /Gooseberry/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await page.getByRole('link', { name: /Gooseberry/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Care schedule' })).toBeVisible();
});
