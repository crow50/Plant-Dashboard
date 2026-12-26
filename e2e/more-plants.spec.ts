import { test, expect } from '@playwright/test';

// Issue #169: more plants to choose from. A guide nobody has reviewed says so in the picker, and a
// plant that is not in the list is one search away from being added as the owner's own.
test('unreviewed guides are marked, and a plant of your own is added from the search', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();

  // A guide whose core section nobody has signed off says so, in the list and on the form.
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  // Every built-in guide is unreviewed until the owner signs its core section off again (issue #128 cleared
  // the seven that had been); the badge goes when a guide has its stamp, which no guide does right now.
  await expect(page.getByRole('button', { name: /^Blueberry/ })).toContainText('Not reviewed');
  await page.getByLabel('Search Plant Guides').fill('pecan');
  await expect(page.getByRole('button', { name: /^Pecan/ })).toContainText('Not reviewed');
  await page.getByRole('button', { name: /^Pecan/ }).click();
  await expect(page.getByText('The facts in this guide have not been reviewed yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Choose another guide' }).click();

  // A name the guides do not have is offered as the owner's own; an exact match is not.
  await page.getByLabel('Search Plant Guides').fill('Pecan');
  await expect(page.getByRole('link', { name: /as my own plant/ })).toHaveCount(0);
  await page.getByLabel('Search Plant Guides').fill('Tomatillo');
  await page.getByRole('link', { name: 'Add “Tomatillo” as my own plant' }).click();

  // The short form: a name and a lifecycle, the rest behind a button.
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Tomatillo');
  await expect(page.getByLabel('Spacing (inches)')).toBeHidden();
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('alert')).toContainText('annual, biennial or perennial');
  await page.getByLabel('Lifecycle').selectOption('annual');
  await page.getByRole('button', { name: 'More about this plant (optional)' }).click();
  await expect(page.getByLabel('Spacing (inches)')).toBeVisible();
  await page.getByRole('button', { name: 'Save guide' }).click();

  // On to adding it, in the Area it was started from.
  await expect(page.getByRole('heading', { name: 'Add Tomatillo' })).toBeVisible();
  await expect(page.getByLabel('Area')).toHaveValue(/.+/);
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByRole('heading', { name: 'Tomatillo' })).toBeVisible();
  await expect(page.getByText('Facts: Your own guide.')).toBeVisible();
});
