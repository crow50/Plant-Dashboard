import { expect, test } from '@playwright/test';

// Issue #189: intervals and spacing read in the unit they come to evenly.
test('a Plant page reads intervals in weeks, months and years, and spacing in feet', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();

  // Blueberry: water 3 days, feed 60 days, amend 730 days, harvest 6 days, inspect 2 weeks; spacing 48 in.
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('blueberry');
  await page.getByRole('button', { name: /^Blueberry/ }).click();
  const starts = page.getByText('Tasks it starts with').locator('..');
  await expect(starts).toContainText('Feed every 2 months');
  await expect(starts).toContainText('Amend the soil every 2 years');
  await expect(starts).toContainText('Water every 3 days');
  await expect(starts).toContainText('Inspect every 2 weeks');
  await page.getByRole('button', { name: 'Add Plant' }).click();

  const schedule = page.getByRole('heading', { name: 'Care schedule' }).locator('..');
  await expect(schedule).toContainText('Feed every 2 months');
  await expect(schedule).toContainText('Amend the soil every 2 years');
  await expect(schedule).not.toContainText('730 days');
  const spacing = page.getByText('Spacing', { exact: true }).locator('..');
  await expect(spacing).toContainText('4 ft');
  await expect(spacing).not.toContainText('48 in');

  // Pecan: spacing 480 in, inspect 30 days.
  await page.getByRole('link', { name: 'Back to Back bed' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('pecan');
  await page.getByRole('button', { name: /^Pecan/ }).click();
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByText('Spacing', { exact: true }).locator('..')).toContainText('40 ft');
  await expect(page.getByRole('heading', { name: 'Care schedule' }).locator('..')).toContainText('Inspect every month');
});
