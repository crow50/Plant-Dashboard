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
  await expect(page.getByRole('region', { name: 'Facts' })).toContainText('Fungus');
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

  test('a guide opens on its description and a grid of facts, with its sections folded', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('link', { name: 'Garden', exact: true })).toBeVisible(); // the garden is saved before we leave
    await page.goto('/guides/lychee');
    try {
      await expect(page.getByRole('heading', { level: 1, name: 'Lychee' })).toBeVisible();
    } catch (error) {
      throw new Error(`${error}\nTMPDIAG errors: ${errors.join(' | ')}\nTMPDIAG url: ${page.url()}\nTMPDIAG body: ${(await page.locator('body').innerText()).slice(0, 600)}`);
    }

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
