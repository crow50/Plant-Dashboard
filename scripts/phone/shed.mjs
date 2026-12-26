// The Shed walked on the real phone: real touches and typing where the phone can behave unlike a
// desktop browser (keyboard, pickers), the rest through Chrome. `npm run phone`.
import { expect as baseExpect } from '@playwright/test';
import { onPhone } from './session.mjs';

const expect = baseExpect.configure({ timeout: 30_000 });

function check(passed, what) {
  if (!passed) throw new Error(`Failed: ${what}`);
  console.log(`ok  ${what}`);
}

await onPhone(async phone => {
  const { page, shot, tap, see, shell, keyboardShown, hideKeyboard, back, offline, overflow } = phone;
  const stock = page.getByTestId('stock');
  const fits = async screen => check((await overflow()) <= 0, `${screen} fits the screen`);
  const link = name => page.getByRole('link', { name, exact: true });
  const button = name => page.getByRole('button', { name, exact: true });

  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await button('Next').click();
  await page.getByRole('radio', { name: 'A few pots or a windowsill' }).check();
  await button('Create Garden').click();
  await link('Shed').click();
  await expect(page.getByText(/how much of each you have left/)).toBeVisible();
  await shot('1-empty-shed');

  await link('Add Supply').click();
  const focused = () => page.evaluate(() => document.activeElement?.id);
  await tap(page.getByLabel('Name'));
  check((await focused()) === 'supply-name' && keyboardShown(), 'a touch on Name opens the keyboard');
  shell('input text "Citrus%sfeed"');
  await back();
  await tap(page.getByLabel('Quantity'));
  check(
    (await focused()) === 'supply-quantity' && keyboardShown(),
    'a touch on Quantity opens the keyboard',
  );
  await shot('2-number-keyboard');
  shell('input text 40');
  await back();
  await expect(page.getByLabel('Name')).toHaveValue('Citrus feed');
  await expect(page.getByLabel('Quantity')).toHaveValue('40');

  await tap(page.getByLabel('Unit', { exact: true }));
  await see('gal');
  check(true, 'a touch on Unit opens the list of units');
  await shot('3-unit-picker');
  await back();

  await page.getByLabel('N-P-K').fill('12-4-8');
  await page.getByLabel('Weight', { exact: true }).fill('226');
  await page.getByLabel('Low-stock level (lb)').fill('5');
  await hideKeyboard();
  await fits('the Supply form');
  await page.getByLabel('Weight', { exact: true }).scrollIntoViewIfNeeded();
  await shot('4-form-density');

  await tap(button('Add to Shed'));
  await expect(stock).toHaveText('40 lb');
  await expect(page.getByText('1 cup weighs 226 g')).toBeVisible();

  await button('Restock').click();
  await page.getByLabel('Amount to add').fill('32');
  await page.getByLabel('Unit of the amount').selectOption('oz');
  await expect(page.getByRole('status')).toHaveText('32 oz ≈ 2 lb. 42 lb after.');
  await fits('restock');
  await hideKeyboard();
  await page.getByRole('status').scrollIntoViewIfNeeded();
  await shot('5-restock-preview');
  await button('Add').click();
  await expect(stock).toHaveText('42 lb');
  check(true, 'restock in ounces adds to a stock in pounds');

  await button('Change unit').click();
  await page.getByLabel('New unit').selectOption('gal');
  await page.getByLabel('Convert').check();
  await expect(page.getByRole('status')).toHaveText(
    'Stock becomes 5.27 gal, low-stock level 0.63 gal.',
  );
  await button('Change stock unit').scrollIntoViewIfNeeded();
  await shot('6-convert-preview');
  await button('Change stock unit').click();
  await expect(stock).toHaveText('5.27 gal');
  check(true, 'converting pounds to gallons uses the density');

  await link('Edit').click();
  await expect(page.getByLabel('Weight', { exact: true })).toHaveValue('226');
  await page.getByLabel('Name').fill('Citrus and blueberry feed');
  await button('Save').click();
  await expect(page.getByRole('heading', { name: 'Citrus and blueberry feed' })).toBeVisible();

  await button('Stocktake').click();
  await page.getByLabel('How much is there now (gal)').fill('0');
  await button('Save count').click();
  await expect(stock).toHaveText('0 gal');
  await expect(page.getByText('restock', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Shed', exact: true }).click();
  await expect(page.getByText('restock', { exact: true })).toBeVisible();
  await fits('the Shed list');
  await shot('7-list-restock');
  check(true, 'an empty Supply says restock on its page and in the list');

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await offline(async () => {
    await page.reload();
    await expect(page.getByRole('link', { name: /Citrus and blueberry feed/ })).toBeVisible();
    await shot('8-offline-reload');
  });
  check(true, 'the Shed is still there after an offline reload');

  await page.getByRole('link', { name: /Citrus and blueberry feed/ }).click();
  await button('Delete').click();
  await button('Yes, delete Citrus and blueberry feed').click();
  await expect(page.getByText(/how much of each you have left/)).toBeVisible();
  check(true, 'deleting asks first, then removes it');
});

console.log('The Shed passed on the phone.');
