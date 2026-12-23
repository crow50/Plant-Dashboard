import { test, expect } from '@playwright/test';

test('the first screen names the app and restores from a button, not the raw file control', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Plant Dashboard', { exact: true })).toBeVisible();

  const create = (await page.getByRole('button', { name: 'Create Garden' }).boundingBox())!;
  const restore = page.getByText('Restore from a backup file');
  expect((await restore.boundingBox())!.y).toBeGreaterThan(create.y);

  // The label opens the picker, and the control it stands for still takes the keyboard.
  const chooser = page.waitForEvent('filechooser');
  await restore.click();
  await chooser;
  await page.getByLabel('Restore from a backup file').focus();
  await expect(page.getByLabel('Restore from a backup file')).toBeFocused();
});

test('a picked file that is not a backup is reported', async ({ page }) => {
  await page.goto('/');
  await page
    .getByLabel('Restore from a backup file')
    .setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText("isn't a Plant Dashboard backup");
});
