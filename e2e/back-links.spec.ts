import { expect, test, type Locator } from '@playwright/test';

// Issue #202: every way back looks the same as the rest of the app: white, normal size, an icon arrow, 44 px to tap.
async function expectBackStyle(back: Locator) {
  const look = await back.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      color: style.color,
      size: style.fontSize,
      height: element.getBoundingClientRect().height,
      icon: element.querySelector('svg') !== null,
      text: element.textContent ?? '',
    };
  });
  expect(look.color).toBe('rgb(255, 255, 255)');
  expect(look.size).toBe('16px');
  expect(look.height).toBeGreaterThanOrEqual(44);
  expect(look.icon, 'an icon arrow, not a typed character').toBe(true);
  expect(look.text).not.toContain('←');
}

test('every back link is white, normal size, an icon arrow and 44 px high', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();

  // Area page, and the soil test form from it.
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await expectBackStyle(page.getByRole('link', { name: 'Back to Garden' }));
  await page.getByRole('link', { name: 'Add a soil test' }).click();
  await expectBackStyle(page.getByRole('link', { name: 'Back to Back bed' }));
  await page.getByRole('link', { name: 'Back to Back bed' }).click();

  // Add a Plant: the list, then the form.
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await expectBackStyle(page.getByRole('link', { name: 'Back', exact: true }));
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).click();
  await expectBackStyle(page.getByRole('button', { name: 'Choose another guide' }));
  await page.getByRole('button', { name: 'Add Plant' }).click();

  // The Plant page.
  await expectBackStyle(page.getByRole('link', { name: 'Back to Back bed' }));

  // The Shed.
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await page.getByLabel('Name').fill('Compost');
  await page.getByLabel('Quantity').fill('2');
  await page.getByRole('button', { name: 'Add to Shed' }).click();
  await expectBackStyle(page.getByRole('link', { name: 'Back to Shed' }));

  // A Plant Guide of your own.
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add a guide' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Gooseberry');
  await page.getByLabel('Lifecycle').selectOption('perennial');
  await page.getByRole('button', { name: 'Save guide' }).click();
  await expectBackStyle(page.getByRole('link', { name: 'Back to Garden' }));
});
