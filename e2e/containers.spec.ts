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
  await page.getByLabel('Container size').fill('1 gallon');
  await page.getByLabel('Container material').fill('fabric');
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
  await expect(page.getByLabel('Container size')).toHaveValue('1 gallon');
  await page.getByLabel('Container size').fill('5 gallon');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Grown in a container: 5 gallon fabric')).toBeVisible();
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
  await page.getByLabel('Container size').fill('2 gallon');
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
  expect(file.schemaVersion).toBe(2);
  expect(file.area.find((a: { name: string }) => a.name === 'Patio')).toMatchObject({ kind: 'other' });
  expect(file.area.find((a: { name: string }) => a.name === 'Patio')).not.toHaveProperty('containerSize');
  expect(file.plant.find((p: { name: string }) => p.name === 'Aloe vera').container).toEqual({ size: '1 gallon', material: 'fabric' });
});
