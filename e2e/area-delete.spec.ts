import { expect, test } from '@playwright/test';

// Issue #181: an Area made by mistake, or a starter Area not wanted, can be deleted.
test('an empty Area is deleted with its soil tests; one with Plants or Areas inside is not', async ({ page }) => {
  const console_: string[] = [];
  page.on('console', message => message.type() === 'error' && console_.push(message.text()));
  page.on('pageerror', error => console_.push(String(error)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  const garden = () => page.getByRole('link', { name: 'Garden', exact: true }).click();
  const addArea = async (name: string, inside?: string) => {
    await garden();
    await page.getByRole('link', { name: 'Add Area' }).click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    if (inside) await page.getByLabel('Inside').selectOption({ label: inside });
    await page.getByRole('button', { name: 'Add Area' }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
  };
  await addArea('Mistake');
  await addArea('Beds');
  await addArea('Bed 1', 'Beds');

  // Areas inside: not yet.
  await garden();
  await page.getByRole('link', { name: /^Beds/ }).click();
  await expect(page.getByText('To delete this Area, first delete or move its Areas inside it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete this Area' })).toHaveCount(0);

  // A Plant: not yet.
  await garden();
  await page.getByRole('link', { name: /^Bed 1/ }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).click();
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await page.getByRole('link', { name: /Bed 1/ }).click();
  await expect(page.getByText(/first delete or move its Plants/)).toBeVisible();

  // An empty one, with a soil test: cancel, then delete.
  await garden();
  await page.getByRole('link', { name: /^Mistake/ }).click();
  await page.getByRole('link', { name: 'Add a soil test' }).click();
  await page.getByLabel('pH', { exact: true }).fill('6.2');
  await page.getByRole('button', { name: 'Save soil test' }).click();
  await page.getByRole('button', { name: 'Delete this Area' }).click();
  await expect(page.getByText('This deletes Mistake and its soil test. It cannot be undone.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Mistake' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete this Area' }).click();
  await page.getByRole('button', { name: 'Yes, delete Mistake' }).click();

  // Exact: the Area's own page has an "Areas inside" heading, which would pass before the delete is done.
  await expect(page.getByRole('heading', { name: 'Areas', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Mistake/ })).toHaveCount(0);
  await page.reload();
  // The Area list has drawn (Beds is there) before "Mistake is gone" means anything.
  await expect(page.getByRole('link', { name: /^Beds/ })).toBeVisible({ timeout: 15_000 }).catch(async error => {
    // Say what the page shows: this has failed on CI and nowhere else.
    throw new Error(`${error.message}\nAt ${page.url()} the page reads: ${(await page.locator('body').innerText()).replace(/\n+/g, ' / ')}\nErrors: ${console_.join(' | ') || 'none'}`);
  });
  await expect(page.getByRole('link', { name: /^Mistake/ })).toHaveCount(0);
});
