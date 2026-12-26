import { expect, test, type Page } from '@playwright/test';

// Issue #82 (design settled in #58, variant B). The built-in guides list no companions or bad neighbours yet, so
// this walks what real data does show: the panel, the Fit check's pH bar, "Add anyway", and "Fits better in".
async function areaWithSoil(page: Page, name: string, ph?: string) {
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Add Area' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  if (ph) {
    await page.getByRole('link', { name: 'Add a soil test' }).click();
    await page.getByLabel('pH', { exact: true }).fill(ph);
    await page.getByRole('button', { name: 'Save soil test' }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
}

test('the Neighbours panel is on every Area page, and says when nothing is known', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await areaWithSoil(page, 'Herb bed');
  const panel = page.getByRole('region', { name: 'Neighbours' });
  await expect(panel.getByRole('button', { name: /Neighbours/ })).toContainText('0 clashes · 0 pairings');
  await expect(panel).toContainText('Nothing known about the Plants here growing together.');
  await panel.getByRole('button', { name: /Neighbours/ }).click();
  await expect(panel).not.toContainText('Nothing known');
  await panel.getByRole('button', { name: /Neighbours/ }).click();
  await expect(panel).toContainText('Nothing known');
});

test('the Fit check shows the pH range against the Soil Test, says "Add anyway" on a concern, and offers a better Area', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await areaWithSoil(page, 'Sweet bed', '7.2');
  await areaWithSoil(page, 'Acid bed', '5');
  await areaWithSoil(page, 'Untested bed');

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: /Sweet bed/ }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  await page.getByRole('button', { name: /^Blueberry/ }).click();

  const fit = page.getByRole('region', { name: 'Fit check' });
  await expect(fit).toContainText('Worth a look');
  await expect(fit).toContainText('Blueberry likes pH 4 to 5.5');
  await expect(fit).toContainText('has pH 7.2, outside that range');
  await expect(fit).toContainText('No known relationships here.');
  await expect(fit).toContainText('Needs acid soil'); // the guide's advisory, in the card
  await expect(page.getByText('Before you add it')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add anyway' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add Plant', exact: true })).toHaveCount(0);

  // The Area with pH 5 fits; the untested one is not offered (nothing says it fits).
  await expect(fit.getByRole('button', { name: 'Acid bed' })).toBeVisible();
  await expect(fit.getByRole('button', { name: 'Untested bed' })).toHaveCount(0);
  await fit.getByRole('button', { name: 'Acid bed' }).click();
  await expect(page.getByLabel('Area')).toHaveValue(/.+/);
  await expect(fit).toContainText('No concerns');
  await expect(fit).toContainText("has pH 5, inside that range");
  await page.getByRole('button', { name: 'Add Plant', exact: true }).click();

  // The Plant page: neighbours columns and the pH bar.
  const detail = page.getByRole('region', { name: 'Neighbours and soil' });
  await expect(detail).toContainText('Pairs well');
  await expect(detail).toContainText('Clashes');
  await expect(detail).toContainText('None here');
  await expect(detail).toContainText('Blueberry likes pH 4 to 5.5');
});

test('adding anyway is never blocked, and an Area with no Soil Test says so', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await areaWithSoil(page, 'Sweet bed', '7.2');
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  await page.getByRole('button', { name: /^Blueberry/ }).click();
  await page.getByRole('button', { name: 'Add anyway' }).click();
  await expect(page.getByRole('heading', { name: 'Blueberry', exact: true })).toBeVisible();

  await areaWithSoil(page, 'Untested bed');
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).click();
  await expect(page.getByRole('region', { name: 'Fit check' })).toContainText('No soil test with a pH in this Area.');
  await expect(page.getByRole('button', { name: 'Add Plant', exact: true })).toBeVisible();
});
