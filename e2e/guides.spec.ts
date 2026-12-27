import { expect, test } from '@playwright/test';
import { createGarden } from './setup';

// Issue #221: every built-in guide can be browsed and read on its own, without making a Plant.
test('browse the guides, read one, and come back to the same place', async ({ page }) => {
  await page.goto('/');
  await createGarden(page);
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Browse the built-in guides' }).click();
  await expect(page).toHaveTitle('Plant Guides · Plant Dashboard');

  // Searched rather than filtered by sign-off, so that signing guides off never changes this test.
  await page.getByLabel('Search by name, use or layer').fill('herb');
  const list = page.getByRole('list', { name: 'Plant Guides' });
  await expect(list.getByRole('link', { name: /^Blueberry/ })).toHaveCount(0);
  await list.getByRole('link').last().scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => document.documentElement.scrollTop);
  expect(before).toBeGreaterThan(0);
  await list.getByRole('link').last().click();

  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Sources' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.getByRole('link', { name: 'Back to Plant Guides' }).click();
  await expect(page.getByLabel('Search by name, use or layer')).toHaveValue('herb');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollTop)).toBe(before);

  // A guide's own address works from a cold start, a fungus included.
  await page.goto('/guides/wine-cap');
  await expect(page.getByText(/^Fungus · /)).toBeVisible(); // the layer leads the tags under the name
});

// EJ, 2026-12-27: the list chips read as if companions were missing, and a guide was a wall of text. One line on the list,
// and on a guide: description, a small grid of facts, then sections that fold, with a marker (not a box) for a flagged fact.
test.describe('on a phone', () => {
  test.use({ viewport: { width: 384, height: 693 } });

  test('the list says how far a guide is reviewed in one line, and says nothing when none is', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('link', { name: 'Garden', exact: true })).toBeVisible(); // the garden is saved before we leave
    await page.goto('/guides');
    const list = page.getByRole('list', { name: 'Plant Guides' });
    await expect(list.getByRole('link', { name: /^Aloe vera/ })).toContainText('Reviewed 1 of 3 sections');
    await expect(list.getByRole('link', { name: /^African blue basil/ })).not.toContainText('Reviewed');
    await expect(page.getByText(/: not yet/)).toHaveCount(0);
  });

  test('the search box has its own clear button: big, in the theme, and Chrome\'s small blue x is hidden', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('link', { name: 'Garden', exact: true })).toBeVisible();
    await page.goto('/guides');
    const box = page.getByLabel('Search by name, use or layer');
    await expect(page.getByRole('button', { name: 'Clear search' })).toHaveCount(0);
    await box.fill('basil');
    const clear = page.getByRole('button', { name: 'Clear search' });
    const size = (await clear.boundingBox())!;
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
    const field = (await box.boundingBox())!;
    expect(size.x + size.width, 'inside the box, at its right edge').toBeLessThanOrEqual(field.x + field.width + 1);
    expect(size.x).toBeGreaterThan(field.x + field.width / 2);
    // Chrome's own x is not drawn. (getComputedStyle cannot see that pseudo-element, so the rule itself is read.)
    const hidden = await page.evaluate(() => {
      const hides = (rules: CSSRuleList): boolean =>
        [...rules].some(rule =>
          rule instanceof CSSStyleRule
            ? rule.selectorText.includes('::-webkit-search-cancel-button') && rule.style.display === 'none'
            : 'cssRules' in rule && hides((rule as CSSGroupingRule).cssRules),
        );
      return [...document.styleSheets].some(sheet => hides(sheet.cssRules));
    });
    expect(hidden, 'the native cancel button is hidden by the stylesheet').toBe(true);
    const count = await page.getByRole('list', { name: 'Plant Guides' }).getByRole('link').count();
    expect(count).toBeLessThan(129);
    await clear.click();
    await expect(box).toHaveValue('');
    await expect(box).toBeFocused();
    await expect(page.getByRole('button', { name: 'Clear search' })).toHaveCount(0);
    await expect.poll(() => page.getByRole('list', { name: 'Plant Guides' }).getByRole('link').count()).toBeGreaterThan(count);
  });

  test('a guide opens on its description and a grid of facts, with its sections folded', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('link', { name: 'Garden', exact: true })).toBeVisible(); // the garden is saved before we leave
    await page.goto('/guides/lychee');
    await expect(page.getByRole('heading', { level: 1, name: 'Lychee' })).toBeVisible();

    const grid = (await page.locator('dl').first().boundingBox())!;
    const text = (await page.getByText(/^An evergreen tree with clusters/).boundingBox())!;
    expect(text.y + text.height, 'the description comes before the facts').toBeLessThanOrEqual(grid.y);
    // Care is open; feeding, companions and the rest are folded until asked for.
    const open = await page.locator('details').evaluateAll(all => all.map(d => [d.querySelector('summary h2')!.textContent!.trim(), (d as HTMLDetailsElement).open]));
    expect(Object.fromEntries(open as [string, boolean][])).toMatchObject({ 'Care and schedule': true, Toxicity: false, Feeding: false, Companions: false });
    await expect(page.getByText(/^Most at once/)).toBeHidden();
    await page.getByText('Feeding', { exact: true }).click();
    await expect(page.getByText(/^Most at once/)).toBeVisible();

    // A flagged fact has a small marker. Its detail opens across the width under its row, and no tile stretches.
    const tiles = page.locator('dl > div');
    const before = await tiles.evaluateAll(all => all.map(t => t.getBoundingClientRect().height));
    await page.getByRole('button', { name: /^Source check: .*Coldest Hardiness Zone/ }).click();
    const panel = (await page.locator('#flag-zones').boundingBox())!;
    expect(panel.width, 'the detail has the whole row').toBeGreaterThan(300);
    expect(panel.x + panel.width).toBeLessThanOrEqual(384);
    expect(await tiles.evaluateAll(all => all.map(t => t.getBoundingClientRect().height))).toEqual(before);
    await expect(page.locator('#flag-zones')).toContainText('Only one source speaks to this.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(384);
  });
});
