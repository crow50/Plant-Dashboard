import { expect, test } from '@playwright/test';

// Issues #211, #212, #213: the fungus Layer is part of the app wherever a Layer is, a mushroom is started by
// inoculating a substrate, and its harvest Task can have two seasons.
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Shade bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
});

test('the mushroom guides are found by their layer, marked unreviewed, and listed as Fungus', async ({ page }) => {
  await page.getByLabel('Search Plant Guides').fill('fungus');
  const picker = page.getByRole('list', { name: 'Plant Guides' });
  // The four from #215 and the twelve from PR #220.
  const names = [
    'Shiitake mushroom',
    'Oyster mushroom',
    "Lion's mane mushroom",
    'Wine cap mushroom',
    'Almond agaricus',
    'Beech mushroom (shimeji)',
    'Blue oyster mushroom',
    'Chestnut mushroom',
    'Chicken of the woods',
    "Elm oyster ('Popham')",
    'Golden oyster mushroom',
    'Italian oyster mushroom',
    'King trumpet mushroom',
    'Pink oyster mushroom',
    'Pioppino mushroom',
    'Snow oyster mushroom',
  ];
  await expect(picker.getByRole('button')).toHaveCount(names.length);
  for (const name of names) {
    const row = picker.getByRole('button', { name: new RegExp(`^${name.replace(/[()]/g, '\\$&')}`) });
    await expect(row).toContainText('Fungus');
    await expect(row).toContainText('Not reviewed');
  }
  // Nothing else is a Fungus, and the mushrooms are not ground cover any more.
  await page.getByLabel('Search Plant Guides').fill('ground cover');
  await expect(picker.getByRole('button', { name: /mushroom/ })).toHaveCount(0);
});

test('a mushroom is started by inoculating, and says so, with its seasons', async ({ page }) => {
  await page.getByLabel('Search Plant Guides').fill('shiitake');
  await page.getByRole('button', { name: /^Shiitake/ }).click();
  await expect(page.getByText('Harvest every week in Oct to Mar')).toBeVisible();
  await page.getByRole('button', { name: 'Add Plant' }).click();

  await expect(page.getByRole('heading', { name: 'About this plant' }).locator('..')).toContainText('LayerFungus');
  const start = page.getByRole('heading', { name: 'How to start it' }).locator('..');
  await expect(start).toContainText('Dec to Feb: inoculate logs (Zones 8a to 9b)');
  await expect(page.getByText('Facts: Not reviewed yet.').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Toxicity' }).locator('..')).toContainText('flagellate dermatitis');
});

test("lion's mane has two harvest seasons", async ({ page }) => {
  await page.getByLabel('Search Plant Guides').fill('lion');
  await page.getByRole('button', { name: /^Lion's mane/ }).click();
  await expect(page.getByText('Harvest every week in Mar to May and Oct to Nov')).toBeVisible();
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByRole('heading', { name: 'Care schedule' }).locator('..')).toContainText('Harvest every week in Mar to May and Oct to Nov');
});

test('Fungus is a Layer you can pick on a Plant and in a guide of your own', async ({ page }) => {
  // On a Plant: override the layer.
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).click();
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByLabel('Layer').locator('option', { hasText: 'Fungus' })).toHaveCount(1);
  await page.getByLabel('Layer').selectOption('Fungus');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'About this plant' }).locator('..')).toContainText('LayerFungus');

  // In a guide of your own.
  await page.goto('/guides/new');
  await page.getByLabel('Name', { exact: true }).fill('Reishi');
  await page.getByLabel('Lifecycle').selectOption('perennial');
  await expect(page.getByLabel('Layer').locator('option', { hasText: 'Fungus' })).toHaveCount(1);
  await page.getByLabel('Layer').selectOption('Fungus');
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('heading', { name: 'Reishi' })).toBeVisible();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: /Shade bed/ }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('fungus');
  await expect(page.getByRole('button', { name: /^Reishi/ })).toContainText('Fungus');
});
