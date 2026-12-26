import { expect, test } from '@playwright/test';

// Issue #203: a container is how a Plant is grown, not a kind of Area.
test('Areas have no container kind; a Plant is added in a container, shown, edited and put in the ground', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Porch');
  const kinds = await page.getByLabel('Kind').locator('option').allInnerTexts();
  expect(kinds).not.toContain('Container');
  await expect(page.getByLabel('Container size')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add Area' }).click();

  // Add a Plant in a container.
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('aloe');
  await page.getByRole('button', { name: /Aloe vera/ }).click();
  await expect(page.getByRole('radio', { name: 'In the ground' })).toBeChecked();
  await expect(page.getByLabel('Container size')).toHaveCount(0);
  await page.getByRole('radio', { name: 'In a container' }).check();
  await page.getByLabel('Container size').fill('1');
  await expect(page.getByLabel('Unit')).toHaveValue('gallon');
  await page.getByLabel('Container material').selectOption('Fabric');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByText('Grown in a container: 1 gallon fabric')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Where it grows' })).toBeVisible();

  // Listed with its pot.
  await page.getByRole('link', { name: 'Back to Porch' }).or(page.getByRole('link', { name: /Porch/ }).first()).click();
  await expect(page.getByRole('link', { name: /Aloe vera, 1 gallon fabric/ })).toBeVisible();

  // The Area is just a place: still has soil tests, Areas inside and Plants, and can host more Plants.
  await expect(page.getByRole('link', { name: 'Add a soil test' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add an Area inside' })).toBeVisible();

  // Edit: bigger pot, then into the ground.
  await page.getByRole('link', { name: /Aloe vera/ }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByLabel('Container size')).toHaveValue('1');
  await expect(page.getByLabel('Container material')).toHaveValue('fabric');
  await page.getByLabel('Container size').fill('5');
  await page.getByLabel('Unit').selectOption('Liters');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Grown in a container: 5 liter fabric')).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('radio', { name: 'In the ground' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Grown in a container/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Where it grows' }).locator('..')).toContainText('In the ground');
});

test("a container's rain and soil are read before the Area's", async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Yard');
  await page.getByLabel('pH').fill('7.2');
  await page.getByLabel('Texture').fill('Sand');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).first().click();
  await page.getByLabel('Name').fill('Pot basil');
  await page.getByRole('radio', { name: 'In a container' }).check();
  await page.getByLabel('Container size').fill('2');
  await page.getByText('More about the container (optional)').click();
  await page.getByLabel('Rain').selectOption('yes');
  await page.getByLabel('Potting mix pH').fill('6.3');
  await page.getByRole('button', { name: 'Add Plant' }).click();

  const where = page.getByRole('heading', { name: 'Where it grows' }).locator('..');
  await expect(where).toContainText('Does not reach it (from its container)');
  await expect(where).toContainText('6.3 (from its container)');
  // Texture was not set on the container, so the Area's is used.
  await expect(where).toContainText('Sand (from Yard)');
});

// A backup written before this change (schema version 1, a container Area holding an Aloe) restores and migrates.
test('an old backup with a container Area restores: the Plant takes the pot, the Area is a place', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Restore from a backup file').setInputFiles('e2e/fixtures/v1-container-backup.json');
  await expect(page.getByText('Old Garden')).toBeVisible();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Old Garden' })).toBeVisible();
  // Still there, now a plain place with its zone, and nothing says Container.
  const row = page.getByRole('link', { name: /Patio pots/ });
  await expect(row).toContainText('Other');
  await expect(row).toContainText('Permaculture Zone 1');
  await row.click();
  await expect(page.getByRole('link', { name: /Aloe vera, 1 gallon fabric/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add an Area inside' })).toBeVisible();
  await page.getByRole('link', { name: /Aloe vera/ }).click();
  await expect(page.getByText('Grown in a container: 1 gallon fabric')).toBeVisible();

  // The Area can now be renamed, and deleted once its Plant is gone.
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: /Patio pots/ }).click();
  await page.getByRole('link', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Patio');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Patio' })).toBeVisible();

  // Export again: the file is the current version, with the pot on the Plant.
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export' }).click()]);
  const text = await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8');
  const file = JSON.parse(text);
  expect(file.schemaVersion).toBe(3);
  expect(file.area.find((a: { name: string }) => a.name === 'Patio')).toMatchObject({ kind: 'other' });
  expect(file.area.find((a: { name: string }) => a.name === 'Patio')).not.toHaveProperty('containerSize');
  expect(file.plant.find((p: { name: string }) => p.name === 'Aloe vera').container).toEqual({ size: { amount: 1, unit: 'gallon' }, material: 'fabric' });
});

// Issue #206: size is a whole number and a unit, material a choice; free text from before is read, or kept.
test('the size takes a whole number and a unit, and the material a choice from the list', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Porch');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('aloe');
  await page.getByRole('button', { name: /Aloe vera/ }).click();
  await page.getByRole('radio', { name: 'In a container' }).check();

  const units = await page.getByLabel('Unit').locator('option').allInnerTexts();
  expect(units).toEqual(['Gallons', 'Liters', 'Quarts', 'Pints', 'Inches across', 'Centimeters across']);
  const materials = await page.getByLabel('Container material').locator('option').allInnerTexts();
  expect(materials).toEqual(['Not set', 'Fabric', 'Plastic', 'Clay (terracotta)', 'Ceramic (glazed)', 'Wood', 'Metal', 'Concrete', 'Other']);

  // A whole number only: the box is a number box with a step of one.
  const size = page.getByLabel('Container size');
  await expect(size).toHaveAttribute('type', 'number');
  await expect(size).toHaveAttribute('step', '1');
  await size.fill('1.5');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page).toHaveURL(/plants\/new/);
  await size.fill('12');
  await page.getByLabel('Unit').selectOption('Inches across');
  await page.getByLabel('Container material').selectOption('Clay (terracotta)');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByText('Grown in a container: 12 inch across clay')).toBeVisible();
});

test('a backup with free-text containers restores: readable ones become a size and material, the rest is kept as a note', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Restore from a backup file').setInputFiles('e2e/fixtures/v2-container-free-text-backup.json');
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: /Porch/ }).click();

  // "5 gal" and "Terracotta" are read.
  await expect(page.getByRole('link', { name: /Aloe vera, 5 gallon clay/ })).toBeVisible();
  // "1.5 gallon" is not a whole number and "bamboo" is not on the list: both are kept, as written.
  await expect(page.getByRole('link', { name: /Basil, 1.5 gallon; bamboo/ })).toBeVisible();

  await page.getByRole('link', { name: /Basil/ }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByText('From before, as you wrote it: “1.5 gallon; bamboo”')).toBeVisible();
  await expect(page.getByLabel('Container size')).toHaveValue('');
  // Nothing is lost by saving as it is; the note can be removed on purpose.
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Grown in a container: 1.5 gallon; bamboo')).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Container size').fill('2');
  await page.getByRole('button', { name: 'Remove note' }).click();
  await page.getByLabel('Container material').selectOption('Other');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Grown in a container: 2 gallon other')).toBeVisible();
});
