import { expect, test } from '@playwright/test';

// Issue #128: the seven guides that were signed off before toxicity existed now carry their notes.
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
});

async function addPlant(page: import('@playwright/test').Page, search: string, name: RegExp) {
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill(search);
  await page.getByRole('button', { name }).first().click();
  await page.getByRole('button', { name: 'Add Plant' }).click();
  return page.getByRole('heading', { name: 'Toxicity' }).locator('..');
}

for (const [search, name, expected] of [
  ['lychee', /^Lychee/, ['Undernourished children', 'only ripe fruit', 'not a proven']],
  ['papaya', /^Large-fruited papaya/, ['latex', 'pregnancy', 'latex allergy']],
  ['aloe', /^Aloe vera/, ['strong laxative', 'saponins and anthraquinones', 'dogs, cats and horses']],
] as const) {
  test(`${search} shows what is reported, and never says "not toxic"`, async ({ page }) => {
    const toxicity = await addPlant(page, search, name);
    for (const words of expected) await expect(toxicity).toContainText(words);
    await expect(toxicity).not.toContainText(/not toxic|non-toxic|harmless/i);
    await expect(toxicity).toContainText('exactly which plant');
  });
}

for (const [search, name] of [
  ['blueberry', /^Blueberry/],
  ['banana', /^Dessert banana/],
  ['basil', /^Sweet basil/],
  ['rosemary', /^Culinary rosemary/],
] as const) {
  test(`${search} says what the sources found, which is nothing, and that it is no guarantee`, async ({ page }) => {
    const toxicity = await addPlant(page, search, name);
    await expect(toxicity).toContainText('None of our sources report this plant as toxic');
    await expect(toxicity).toContainText("isn't a guarantee");
  });
}
