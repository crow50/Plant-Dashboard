import { expect, test } from '@playwright/test';

// Guide: African blue basil, whose feeding section is not reviewed yet (the same note as the row EJ saw).
// A Feed row under Coming up carries a long hint ("Suggested: a balanced feed. This guide's feeding section has not been
// reviewed ..."). It once squeezed the Done button to a few pixels, so "Done" wrapped one letter a line. The words must wrap
// and the button keep its width, on the test phone (384 x 693) and on the narrowest phones (320 wide).
for (const width of [384, 320]) {
  test(`Done keeps its width beside a long Feed hint at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 693 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('link', { name: 'Garden', exact: true }).click();
    await page.getByRole('link', { name: 'Add Area' }).click();
    await page.getByLabel('Name').fill('Back bed');
    await page.getByRole('button', { name: 'Add Area' }).click();
    await page.getByRole('link', { name: 'Add a Plant' }).click();
    await page.getByLabel('Search Plant Guides').fill('african blue basil');
    await page.getByRole('button', { name: /african blue basil/i }).first().click();
    await page.getByLabel('Name').fill('Blue');
    await page.getByRole('button', { name: 'Add Plant' }).click();
    await page.getByRole('link', { name: /Back bed/ }).click();
    await page.getByRole('link', { name: /Blue/ }).first().click();

    await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
    const feedRow = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Mark feed done today' }) });
    await expect(feedRow.getByText(/has not been reviewed/)).toBeVisible(); // the long hint is on screen
    await expect(feedRow.getByText(/^Suggested: /)).toBeVisible(); // the label ends in a colon, not run into the sentence

    const done = page.getByRole('button', { name: /^Mark .* done today$/ });
    const count = await done.count();
    expect(count).toBeGreaterThan(1); // Feed and at least one other row to compare with
    for (let i = 0; i < count; i++) {
      const box = (await done.nth(i).boundingBox())!;
      const name = await done.nth(i).getAttribute('aria-label');
      expect(box.width, `${name}: wide enough for the word on one line`).toBeGreaterThanOrEqual(64);
      expect(box.height, `${name}: one line of text, not a column of letters`).toBeLessThan(60);
      expect(box.x + box.width, `${name}: inside the screen`).toBeLessThanOrEqual(width);
    }
    // The page itself does not scroll sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
