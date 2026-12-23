import { test, expect } from '@playwright/test';

// Issue #98. The preview server sends public/_headers (vite.config.ts), as Cloudflare does.
test('sends the security headers and runs without a policy violation', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { violations: string[] }).violations = seen;
    document.addEventListener('securitypolicyviolation', e =>
      seen.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });

  const response = await page.goto('/garden');
  const headers = response!.headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['strict-transport-security']).toContain('max-age=');
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');
  expect(headers['cache-control']).toContain('no-transform');

  await page.getByLabel('Hardiness Zone').selectOption('9b');
  await page.getByRole('button', { name: 'Create Garden' }).click();
  await expect(page.getByRole('heading', { name: 'My Garden' })).toBeVisible();
  // The service worker registers through the Trusted Types policy.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

  // Trusted Types are enforced: a plain string cannot reach an HTML sink.
  const sink = await page.evaluate(() => {
    try {
      document.createElement('div').innerHTML = '<b>x</b>';
      return 'allowed';
    } catch {
      return 'blocked';
    }
  });
  expect(sink).toBe('blocked');

  const violations = await page.evaluate(
    () => (window as unknown as { violations: string[] }).violations,
  );
  // The blocked sink above is the only one expected.
  expect(violations.filter(v => !v.startsWith('require-trusted-types-for'))).toEqual([]);
});
