// The daily loop walked on the real phone (issues #72, #74, #75): add an Area and a Plant, walk Today,
// complete, undo, skip, snooze and log care. Real touches where a thumb or keyboard matters.
// `npm run phone:garden`.
import { expect as baseExpect } from '@playwright/test';
import { onPhone } from './session.mjs';

const expect = baseExpect.configure({ timeout: 30_000 });

function check(passed, what) {
  if (!passed) throw new Error(`Failed: ${what}`);
  console.log(`ok  ${what}`);
}

await onPhone(async phone => {
  const { page, shot, tap, shell, keyboardShown, hideKeyboard, overflow } = phone;
  const fits = async screen => check((await overflow()) <= 0, `${screen} fits the screen`);
  const link = name => page.getByRole('link', { name, exact: true });
  const button = name => page.getByRole('button', { name, exact: true });

  // Skip setup, then make an Area.
  await button('Skip for now').click();
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await link('Garden').click();
  await link('Add Area').click();
  await tap(page.getByLabel('Name'));
  check(keyboardShown(), 'a touch on the Area name opens the keyboard');
  shell('input text "Herb%sbed"');
  await hideKeyboard();
  await button('Add Area').click();
  await expect(page.getByRole('heading', { name: 'Herb bed' })).toBeVisible();

  // Add a Plant by searching the guides.
  await link('Add a Plant').click();
  await tap(page.getByLabel('Search Plant Guides'));
  shell('input text basil');
  await hideKeyboard();
  await fits('the guide list');
  await shot('1-guide-search');
  await tap(page.getByRole('button', { name: /Sweet basil/i }).first());
  await fits('the add-Plant form');
  await page.getByLabel('Area').scrollIntoViewIfNeeded();
  await shot('2-add-plant');
  await tap(button('Add Plant'));
  await expect(page.getByRole('heading', { name: /basil/i })).toBeVisible();
  await expect(page.getByText('Due today')).toBeVisible();
  await fits('the Plant page');
  await shot('3-plant-page');
  check(true, 'a Plant was added from a guide and its water Task is due today');

  // Walk Today.
  await link('Today').click();
  await expect(page.getByText('0 of 1 handled')).toBeVisible();
  await fits('Today');
  await shot('4-today');
  await tap(page.getByRole('button', { name: /mark water done/ }).first());
  await expect(page.getByText('1 of 1 handled')).toBeVisible();
  await expect(page.getByText('All done for today')).toBeVisible();
  await shot('5-today-done');
  await tap(button('Undo'));
  await expect(page.getByText('0 of 1 handled')).toBeVisible();
  check(true, 'a tap completes a Plant on Today and Undo brings it back');

  await tap(button('Snooze…'));
  await tap(button('Tomorrow'));
  await expect(page.getByText('1 of 1 handled')).toBeVisible();
  await tap(button('Undo'));
  await expect(page.getByText('0 of 1 handled')).toBeVisible();
  check(true, 'snooze hides the Task and Undo brings it back');

  // Log care for an earlier day from the Plant page.
  await link('Garden').click();
  await page.getByRole('link', { name: /Herb bed/ }).click();
  await page.getByRole('link', { name: /basil/i }).first().click();
  await tap(button('Log care'));
  await tap(page.getByRole('radio', { name: 'Fed' }));
  await tap(page.getByLabel('Note (optional)'));
  shell('input text "bone%smeal"');
  await hideKeyboard();
  await fits('the Log care form');
  await shot('6-log-care');
  await tap(button('Log it'));
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  await expect(page.getByText(/bone meal/)).toBeVisible();
  check(true, 'care logged with a note shows in History');

  // A guide of your own, then a Plant from it (issue #158).
  await link('Garden').click();
  await tap(page.getByRole('link', { name: 'Add a guide' }));
  await tap(page.getByLabel('Name', { exact: true }));
  check(keyboardShown(), 'a touch on the guide name opens the keyboard');
  shell('input text "Gooseberry"');
  await hideKeyboard();
  await page.getByLabel('Lifecycle').selectOption('perennial');
  await tap(page.getByLabel('Days between water Tasks'));
  check(keyboardShown(), 'a touch on the water interval opens the keyboard');
  shell('input text 4');
  await hideKeyboard();
  await fits('the guide form');
  await shot('7-custom-guide');
  await tap(button('Save guide'));
  await expect(page.getByText('Your own Plant Guide')).toBeVisible();
  await tap(link('Add a Plant'));
  await page.getByLabel('Area').selectOption({ label: 'Herb bed' });
  await tap(button('Add Plant'));
  await expect(page.getByText('Facts: Your own guide.')).toBeVisible();
  await expect(page.getByText('Due today')).toBeVisible();
  await shot('8-custom-plant');
  check(true, 'a Plant of your own guide starts with its Tasks');

  // A soil test on an Area (issue #81).
  await link('Garden').click();
  await page.getByRole('link', { name: /Herb bed/ }).click();
  await tap(page.getByRole('link', { name: 'Add a soil test' }));
  await tap(page.getByLabel('pH', { exact: true }));
  check(keyboardShown(), 'a touch on pH opens the keyboard');
  shell('input text 6.2');
  await hideKeyboard();
  await fits('the soil test form');
  await shot('9-soil-test');
  await tap(button('Save soil test'));
  const latest = page.getByRole('region', { name: 'Latest soil test' });
  await expect(latest).toContainText('6.2');
  await shot('10-area-soil');
  check(true, 'a soil test shows as the latest on the Area');
});

console.log('The garden loop passed on the phone.');
