import { expect, test } from '@playwright/test';
import { createGarden } from './setup';

// Issue #282: the page that says how an agent reads the Plant Guides. Public: it needs no Garden.
test.use({ viewport: { width: 384, height: 693 } });

test('opens with no Garden, lists the tools and routes, and fits a phone', async ({ page }) => {
  await page.goto('/for-agents');
  await expect(page.getByRole('heading', { level: 1, name: 'For agents' })).toBeVisible();
  await expect(page.getByText(/Version .*API version 1\./)).toBeVisible();
  const tools = page.getByRole('region', { name: 'MCP tools' });
  await expect(tools.getByRole('heading', { level: 3 })).toHaveText(['search_guides', 'get_guide_care', 'get_guide_companions', 'get_guide_toxicity', 'get_guide_sources']);
  await expect(page.getByRole('region', { name: 'JSON routes' })).toContainText('GET /api/v1/guides/{id}/toxicity');
  await expect(page.getByText(/Never tell anyone a plant is safe/)).toBeVisible();
  await expect(page.getByText(`${new URL(page.url()).origin}/mcp`, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(384);
  // The setup screen did not take its place.
  await expect(page.getByRole('heading', { name: 'Set up your Garden' })).toHaveCount(0);
});

test('is reachable from Settings, and goes back to the app', async ({ page }) => {
  await page.goto('/');
  await createGarden(page);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'How to use them' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'For agents' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the app' }).click();
  await expect(page.getByRole('link', { name: 'Garden', exact: true })).toBeVisible();
});
