import { expect, test, type Page } from '@playwright/test';

// Issue #75: walk the garden one Area at a time and clear the day's care.
async function addPlant(page: Page, area: string, guide: string, name: string, zone?: string) {
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await page.getByRole('link', { name: 'Add Area' }).click();
  await page.getByLabel('Name').fill(area);
  if (zone) await page.getByLabel(/Permaculture Zone/).selectOption(zone);
  await page.getByRole('button', { name: 'Add Area' }).click();
  await page.getByRole('link', { name: 'Add a Plant' }).click();
  await page.getByLabel('Search Plant Guides').fill(guide);
  await page.getByRole('button', { name: new RegExp(guide, 'i') }).first().click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Add Plant' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await addPlant(page, 'Orchard', 'blueberry', 'Bluey', '4');
  await addPlant(page, 'Herb bed', 'basil', 'Basil pot', '1');
  await page.getByRole('link', { name: 'Today', exact: true }).click();
});

test('Areas come nearest first, a tap completes a Plant, and Undo brings it back', async ({ page }) => {
  await expect(page.getByText('0 of 2 handled')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Herb bed' })).toBeVisible();
  await expect(page.getByText('Area 1 of 2')).toBeVisible();

  await page.getByRole('button', { name: /Basil pot.*mark water done/ }).click();
  await expect(page.getByText('1 of 2 handled')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Watered: Basil pot' })).toBeVisible();
  await expect(page.getByText('Nothing left to do in Herb bed.')).toBeVisible();

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText('0 of 2 handled')).toBeVisible();
  await expect(page.getByRole('button', { name: /Basil pot.*mark water done/ })).toBeVisible();

  await page.getByRole('button', { name: /Next Area: Orchard/ }).click();
  await expect(page.getByRole('heading', { name: 'Orchard' })).toBeVisible();
  await page.getByRole('button', { name: /Bluey.*mark water done/ }).click();
  await page.getByRole('button', { name: 'Previous Area' }).click();
  await page.getByRole('button', { name: /Basil pot.*mark water done/ }).click();
  await expect(page.getByText('All done for today')).toBeVisible();
});

test('the Area arrows are outline icons, centred in 44 px buttons, not typed characters', async ({ page }) => {
  for (const name of ['Previous Area', 'Next Area']) {
    const button = page.getByRole('button', { name, exact: true });
    const look = await button.evaluate(element => {
      const box = element.getBoundingClientRect();
      const icon = element.querySelector('svg');
      const at = icon?.getBoundingClientRect();
      return {
        text: (element.textContent ?? '').trim(),
        icon: icon !== null,
        width: box.width,
        height: box.height,
        iconSize: at?.width,
        offX: at ? at.x + at.width / 2 - (box.x + box.width / 2) : NaN,
        offY: at ? at.y + at.height / 2 - (box.y + box.height / 2) : NaN,
        hidden: icon?.getAttribute('aria-hidden'),
      };
    });
    expect(look.icon, `${name}: an icon`).toBe(true);
    expect(look.text, `${name}: no arrow character`).toBe('');
    expect(look.iconSize, `${name}: the bottom bar's icon size`).toBe(20);
    expect(look.width).toBeGreaterThanOrEqual(44);
    expect(look.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(look.offX), `${name}: centred across`).toBeLessThanOrEqual(1);
    expect(Math.abs(look.offY), `${name}: centred down`).toBeLessThanOrEqual(1);
    expect(look.hidden, `${name}: the label names it, the icon is hidden`).toBe('true');
  }
});

test('skip and snooze clear a group, and both can be undone', async ({ page }) => {
  await page.getByRole('button', { name: 'Skip it' }).click();
  await expect(page.getByText('1 of 2 handled')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText('0 of 2 handled')).toBeVisible();

  await page.getByRole('button', { name: 'Snooze…' }).click();
  await page.getByRole('button', { name: 'Tomorrow' }).click();
  await expect(page.getByText('1 of 2 handled')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText('0 of 2 handled')).toBeVisible();
});

// Issue #185: Escape closes the Snooze choices.
test('Escape closes the Snooze choices', async ({ page }) => {
  await page.getByRole('button', { name: 'Snooze…' }).click();
  await expect(page.getByRole('group', { name: 'Snooze until' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Snooze until' })).toHaveCount(0);
});

// Issue #184: each screen has its own title.
test('each screen has its own page title', async ({ page }) => {
  await expect(page).toHaveTitle('Today · Plant Dashboard');
  await page.getByRole('link', { name: 'Garden', exact: true }).click();
  await expect(page).toHaveTitle('Garden · Plant Dashboard');
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await expect(page).toHaveTitle('Shed · Plant Dashboard');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveTitle('Settings · Plant Dashboard');
});

// Issue #178: a walk row's name holds what it shows (WCAG 2.5.3), so "tap Bluey" works by voice.
test('a walk row is named by what it shows, then what it does', async ({ page }) => {
  const row = page.getByRole('button', { name: /Basil pot/ });
  await expect(row).toHaveAccessibleName(/^Basil pot\s*Due today.*mark water done$/);
});
