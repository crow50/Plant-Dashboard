import { test, expect } from '@playwright/test';

test('setup can be skipped, and the zone is asked for later', async ({ page }) => {
  const ask = page.getByText('Your Garden has no Hardiness Zone yet.');
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();

  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await page.reload();
  await expect(ask).toBeVisible();

  await page.getByRole('link', { name: 'Set your zone' }).click();
  await expect(page.getByRole('heading', { name: 'Edit your Garden' })).toBeVisible();
  await expect(page.getByLabel('Garden name')).toHaveValue('My Garden');
  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Hardiness Zone 9b')).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(ask).toBeHidden();
});
