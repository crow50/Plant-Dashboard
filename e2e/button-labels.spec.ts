import { expect, test, type Page } from '@playwright/test';

// A label sits in the vertical middle of its button. A <button> does that by itself, but a link given min-h-11 once left its text at
// the top with a gap below (Garden: Add Area, Browse the built-in guides, Add a guide). This walks the screens that have such links
// and measures every .btn-* label: the space above the text equals the space below, within 2 px.
test.use({ viewport: { width: 384, height: 693 } });

async function labelsAreCentred(page: Page, screen: string) {
  const found = await page.evaluate(() => {
    const out: { text: string; above: number; below: number; display: string }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.btn-primary, .btn-secondary, .btn-danger')) {
      const text = (el.textContent ?? '').trim();
      const box = el.getBoundingClientRect();
      if (!text || box.height === 0) continue; // icon-only buttons are checked by their own tests
      const range = document.createRange();
      range.selectNodeContents(el);
      const rows = [...range.getClientRects()];
      const top = Math.min(...rows.map(r => r.top));
      const bottom = Math.max(...rows.map(r => r.bottom));
      out.push({ text: text.slice(0, 40), above: top - box.top, below: box.bottom - bottom, display: getComputedStyle(el).display });
    }
    return out;
  });
  expect(found.length, `${screen}: has buttons to check`).toBeGreaterThan(0);
  for (const f of found) {
    expect(Math.abs(f.above - f.below), `${screen}: "${f.text}" (${f.display}) has ${f.above.toFixed(1)} px above its text and ${f.below.toFixed(1)} px below`).toBeLessThanOrEqual(2);
  }
}

test('button labels are vertically centred on the screens that use links as buttons', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await labelsAreCentred(page, 'Today');
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await labelsAreCentred(page, 'Garden, no Areas');
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill('Back bed');
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await labelsAreCentred(page, 'Garden');
  await page.getByRole('link', { name: /Back bed/ }).click();
  await labelsAreCentred(page, 'Area');
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await labelsAreCentred(page, 'Add a Plant');
  await page.goto('/guides');
  await page.getByRole('link', { name: /Sweet basil/ }).first().click();
  await labelsAreCentred(page, 'Guide');
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await labelsAreCentred(page, 'Shed');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await labelsAreCentred(page, 'Settings');
});
