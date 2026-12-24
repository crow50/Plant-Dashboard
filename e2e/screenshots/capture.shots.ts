import { test, expect } from '@playwright/test';
import { DIR } from './global-setup';
import { NOW } from './fixture';
import { SHOTS } from './shots';

// One test per viewport: the shots share one browser profile, so the Garden restored by the third
// one is still there for the rest.
test('every shot', async ({ page }, info) => {
  // Date only: timers stay real, so the app does not wait on a clock that never ticks.
  await page.clock.setFixedTime(new Date(NOW));
  // Nothing outside the preview, so a slow or changed third party cannot change a picture.
  await page.route(url => url.origin !== new URL(info.project.use.baseURL!).origin, route => route.abort());

  for (const [i, shot] of SHOTS.entries()) {
    await shot.open(page);
    await expect(page.getByText(shot.ready).first(), shot.id).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `${DIR}/${info.project.name}/${String(i + 1).padStart(2, '0')}-${shot.id}.png`,
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
      mask: [page.getByText(/^Version /)],
    });
  }
});
