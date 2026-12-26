import { expect, test } from '@playwright/test';

// Issue #183: a link to something that is gone says so, once, instead of landing silently.
test('links to things that are gone land above them with a line saying so', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  // The address is the Area's only once its page has drawn; before that it is still /garden/areas/new.
  await expect(page.getByRole('heading', { name: 'Back bed' })).toBeVisible();
  const areaUrl = page.url();
  expect(areaUrl).not.toMatch(/\/new$/);

  const gone = page.getByText(/isn't here any more/);
  for (const [path, heading, what] of [
    ['/plants/nope', 'Areas', 'Plant'],
    ['/guides/nope', 'Areas', 'Plant Guide'],
    ['/garden/areas/nope', 'Areas', 'Area'],
    ['/garden/areas/nope/edit', 'Areas', 'Area'],
    ['/shed/nope', 'Shed', 'Supply'],
    ['/shed/nope/edit', 'Shed', 'Supply'],
    [`${new URL(areaUrl).pathname}/soil/nope`, 'Back bed', 'soil test'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(gone).toHaveText(`That ${what} isn't here any more. It may have been deleted.`);
    // Shown once: a reload of the page it landed on is quiet.
    await page.reload();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(gone).toHaveCount(0);
  }
});

test('deleting something from its own page does not leave the line behind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await page.getByLabel('Name').fill('Compost');
  await page.getByLabel('Quantity').fill('2');
  await page.getByRole('button', { name: 'Add to Shed' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete Compost' }).click();
  await expect(page.getByRole('heading', { name: 'Shed' })).toBeVisible();
  await expect(page.getByText(/isn't here any more/)).toHaveCount(0);
});

test('deleting an Area from its own page does not leave the line behind', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Mistake');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('button', { name: 'Delete this Area' }).click();
  await page.getByRole('button', { name: 'Yes, delete Mistake' }).click();
  await expect(page.getByRole('heading', { name: 'Areas', exact: true })).toBeVisible();
  await expect(page.getByText(/isn't here any more/)).toHaveCount(0);
});
