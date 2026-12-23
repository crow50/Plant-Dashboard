import type { Page } from '@playwright/test';

/** Through both setup steps, with a zone picked by hand and no starter Areas ticked away. */
export async function createGarden(page: Page, zone = '9b') {
  await page.getByLabel('Hardiness Zone').selectOption(zone);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'A few pots or a windowsill' }).check();
  await page.getByRole('button', { name: 'Create Garden' }).click();
}
