import { expect, test } from '@playwright/test';

// Issue #178: white text on the primary button must reach 4.5:1 (WCAG 2.2 AA, 1.4.3).
const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]: number[]) => 0.2126 * channel(r / 255) + 0.7152 * channel(g / 255) + 0.0722 * channel(b / 255);
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const rgb = (css: string) => css.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);

test('the primary button, at rest and hovered, has 4.5:1 contrast', async ({ page }) => {
  await page.goto('/');
  const next = page.getByRole('button', { name: 'Next' });
  const at = async () => {
    const [color, background] = await next.evaluate(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
    return ratio(rgb(color), rgb(background));
  };
  expect(await at()).toBeGreaterThanOrEqual(4.5);
  await next.hover();
  await page.waitForTimeout(400); // the colour change is a transition
  expect(await at()).toBeGreaterThanOrEqual(4.5);
});
