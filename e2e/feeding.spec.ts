import { expect, test, type Page } from '@playwright/test';

// Issue #78: a due feed Task shows a suggestion that pre-fills the form; identical feeds can be done together.
async function setUp(page: Page, plants: [guide: string, name: string][]) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await page.getByLabel('Name').fill('Feather meal');
  await page.getByLabel('N-P-K').fill('12-4-8');
  await page.getByLabel('Quantity').fill('5');
  await page.getByRole('button', { name: 'Add to Shed' }).click();
  await expect(page.getByTestId('stock')).toHaveText('5 lb');

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  for (const [guide, name] of plants) {
    await page.getByRole('link', { name: 'Add a Plant' }).click();
    await page.getByLabel('Search Plant Guides').fill(guide);
    await page.getByRole('button', { name: new RegExp(guide, 'i') }).first().click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Add Plant' }).click();
    await page.getByRole('link', { name: /Back bed/ }).click();
  }
  // A feed Task is not due for weeks; make it due today, as it would be on the day.
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((resolve, reject) => {
      const open = indexedDB.open('plant-dashboard');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction('task', 'readwrite');
    const store = tx.objectStore('task');
    const all: { kind: string; dueDate: string }[] = await new Promise(resolve => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
    });
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const task of all) if (task.kind === 'feed') store.put({ ...task, dueDate: today });
    await new Promise(resolve => (tx.oncomplete = resolve));
    db.close();
  });
  await page.reload();
  await page.getByRole('link', { name: 'Today', exact: true }).click();
}

test('a feed row suggests a Supply and amount, and tapping it opens the form pre-filled', async ({ page }) => {
  await setUp(page, [['blueberry', 'Bluey']]);
  await expect(page.getByText(/Suggested a nitrogen-led feed: Feather meal, 1 oz\./)).toBeVisible();
  await expect(page.getByText(/Check your product label/)).toBeVisible();

  await page.getByRole('button', { name: /Bluey.*mark feed done/ }).click();
  await expect(page.getByLabel('Supply')).toHaveValue(/.+/);
  await expect(page.getByLabel('Amount')).toHaveValue('1');
  await expect(page.getByLabel('Unit', { exact: true })).toHaveValue('oz');
  await page.getByLabel('Amount').fill('2');
  await page.getByRole('button', { name: 'Log it' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Fed: Bluey' })).toBeVisible();

  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: /Feather meal/ }).click();
  await expect(page.getByTestId('stock')).toHaveText('4.88 lb');
});

test('Done rest works when every Plant would be fed the same, and draws once for each', async ({ page }) => {
  await setUp(page, [['blueberry', 'Bluey'], ['blueberry', 'Berry two']]);
  const feedGroup = page.locator('div.card', { has: page.getByRole('heading', { name: /^Feed/ }) });
  await feedGroup.getByRole('button', { name: 'Done rest (2)' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Fed: 2 Plants' })).toBeVisible();
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: /Feather meal/ }).click();
  // Each 1 oz is 0.0625 lb, kept to 3 decimals (0.063), twice.
  await expect(page.getByTestId('stock')).toHaveText('4.87 lb');
});

test('different suggestions turn Done rest into Review each', async ({ page }) => {
  await setUp(page, [['blueberry', 'Bluey'], ['lychee', 'Lee']]);
  await expect(page.getByRole('button', { name: 'Review each (2)' })).toBeVisible();
  await page.getByRole('button', { name: 'Review each (2)' }).click();
  await expect(page.getByRole('button', { name: 'Log it' })).toBeVisible();
});
