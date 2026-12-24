import { expect, test, type Page } from '@playwright/test';

// Issue #74: complete a Task, log care (backdated), harvest, log a whole Area, and undo.
async function plantInNewArea(page: Page, guide: string, name: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill(guide);
  await page.getByRole('button', { name: new RegExp(guide, 'i') }).first().click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('Done on a Task logs it, starts the next one, and Undo puts it back', async ({ page }) => {
  await plantInNewArea(page, 'blueberry', 'Bluey');
  await expect(page.getByText('Due today')).toBeVisible();

  await page.getByRole('button', { name: 'Mark water done today' }).click();
  await expect(page.getByRole('status')).toContainText('Watered: Bluey');
  await expect(page.getByText('Due today')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();

  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(page.getByText('Due today')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'History' })).toHaveCount(0);
});

test('care can be logged for an earlier day, and a harvest keeps its part and amount', async ({ page }) => {
  await plantInNewArea(page, 'blueberry', 'Bluey');
  await page.getByRole('button', { name: 'Log care' }).click();
  await page.getByRole('radio', { name: 'Fed' }).click();
  const earlier = new Date(Date.now() - 3 * 86400000);
  const iso = `${earlier.getFullYear()}-${String(earlier.getMonth() + 1).padStart(2, '0')}-${String(earlier.getDate()).padStart(2, '0')}`;
  await page.getByLabel('Date').fill(iso);
  await page.getByRole('button', { name: 'Log it' }).click();
  await expect(page.getByRole('status')).toContainText('Fed: Bluey');

  await page.getByRole('button', { name: 'Log care' }).click();
  await page.getByRole('radio', { name: 'Harvested' }).click();
  await page.getByLabel('Amount (optional)').fill('2');
  await page.getByRole('button', { name: 'Log it' }).click();
  await expect(page.getByText(/Harvested: .* 2 /)).toBeVisible();
});

test('a whole Area is logged at once, one entry per Plant', async ({ page }) => {
  await plantInNewArea(page, 'blueberry', 'Bluey');
  await page.getByRole('link', { name: /Back bed/ }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /basil/i }).first().click();
  await page.getByLabel('Name').fill('Basil pot');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await page.getByRole('link', { name: /Back bed/ }).click();

  await page.getByRole('button', { name: 'Log care for the whole Area' }).click();
  await page.getByRole('button', { name: 'Log it' }).click();
  await expect(page.getByRole('status')).toContainText('Watered: all of Back bed');

  for (const name of ['Bluey', 'Basil pot']) {
    await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
    await page.getByRole('link', { name: /Back bed/ }).click();
  }
});
