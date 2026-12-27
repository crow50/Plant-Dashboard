import { expect, test, type Page } from '@playwright/test';

// Issue #186: every button, link, field and choice is at least 44 px each way, on the screens a thumb uses.
// A link inside a sentence is exempt (WCAG 2.5.8): it is as tall as the line.
async function smallTargets(page: Page) {
  return page.evaluate(() => {
    const visible = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
    };
    const inSentence = (e: Element) => {
      const parent = e.closest('p,li');
      return e.tagName === 'A' && parent !== null && (parent.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 12;
    };
    const controls = [...document.querySelectorAll('button,a[href],input:not([type=hidden]):not(.sr-only),select,textarea,summary,[role=radio]')];
    return controls.filter(visible).filter(e => !inSentence(e)).flatMap(e => {
      const input = e as HTMLInputElement;
      const label = (input.type === 'checkbox' || input.type === 'radio') && input.labels?.[0];
      const r = (label || e).getBoundingClientRect();
      const name = (e.getAttribute('aria-label') || (e as HTMLElement).innerText || e.id || e.tagName).replace(/\s+/g, ' ').slice(0, 30);
      return r.height < 43.5 || r.width < 43.5 ? [`${name} ${Math.round(r.width)}x${Math.round(r.height)}`] : [];
    });
  });
}

test('every control is 44 px each way', async ({ page }) => {
  const seen: Record<string, string[]> = {};
  const check = async (screen: string) => void (seen[screen] = await smallTargets(page));

  await page.goto('/');
  await check('welcome');
  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await check('welcome, step two');
  await page.getByRole('radio', { name: 'A few pots or a windowsill' }).check();
  await page.getByRole('button', { name: 'Create Garden' }).click();

  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await check('garden');
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Back bed');
  await check('new area');
  await page.getByRole('button', { name: 'Add Area', exact: true }).click();
  await check('area');
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await check('plant picker');
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).first().click();
  await page.getByRole('radio', { name: 'In a container' }).check();
  await check('add plant, in a container');
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await check('plant');
  await page.getByRole('button', { name: 'Log care' }).click();
  await check('plant, logging care');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await check('plant, editing');

  // A second Area, so Today shows its Area dots.
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Front bed');
  await page.getByRole('button', { name: 'Add Area', exact: true }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill('basil');
  await page.getByRole('button', { name: /Sweet basil/ }).first().click();
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Areas to walk' })).toBeVisible();
  await check('today, two Areas');

  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await check('shed');
  await page.getByRole('link', { name: 'Add Supply' }).click();
  await check('new supply');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await check('settings');
  await page.goto('/guides/new');
  await check('new plant guide');
  await page.goto('/guides');
  await check('guides');
  await page.getByLabel('Search by name, use or layer').fill('basil');
  await check('guides, searched, with the clear button');
  await page.goto('/guides/sweet-basil');
  await check('one guide');
  await page.goto('/guides/pecan');
  await check('one guide, not signed off');
  // A guide with flagged facts: the markers are 44 px each way, and so are the section headings once opened.
  await page.goto('/guides/lychee');
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => (d.open = true)));
  await check('one guide, flags, every section open');

  const small = Object.fromEntries(Object.entries(seen).filter(([, found]) => found.length > 0));
  expect(small).toEqual({});
});
