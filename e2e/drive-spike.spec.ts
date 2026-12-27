import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Issue #83: the temporary Drive sign-in test page. Google is stood in for, and the page is given the Content
// Security Policy that public/_headers says /spike/* gets, so this also proves that policy allows what it needs.
const headers = readFileSync('public/_headers', 'utf8');
const spikeBlock = headers.split(/\n(?=\/)/).find(block => block.startsWith('/spike/*'))!;
const spikeHeader = (name: string) => spikeBlock.split('\n').filter(l => l.startsWith(`  ${name}:`)).map(l => l.slice(name.length + 4))[0];

test('the test page signs in, makes, reads, updates and deletes a file, and keeps a log', async ({ page, context }) => {
  const files: Record<string, { id: string; name: string; body: string }> = {};
  const calls: string[] = [];

  await context.route('**/spike/drive/', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': spikeHeader('Content-Security-Policy') } });
  });
  await context.route('https://accounts.google.com/gsi/client', route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.google = { accounts: { oauth2: { initTokenClient: c => ({ requestAccessToken: o => setTimeout(() => c.callback(o.prompt === 'none' ? { error: 'interaction_required' } : { access_token: 'tok-' + (o.prompt || 'quiet'), expires_in: '3599', scope: c.scope }), 10) }) } } };`,
    }),
  );
  await context.route('https://www.googleapis.com/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    calls.push(`${request.method()} ${url.pathname}${url.search}`);
    expect(request.headers().authorization).toMatch(/^Bearer tok-/);
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const id = url.pathname.split('/').pop()!;
    if (request.method() === 'POST') {
      files.f1 = { id: 'f1', name: 'plant-dashboard-spike.json', body: '{"n":1}' };
      return json({ id: 'f1', name: files.f1.name, modifiedTime: '2026-12-26T14:00:00Z' });
    }
    if (request.method() === 'PATCH') { files[id].body = request.postData() ?? ''; return json({ id, modifiedTime: '2026-12-26T14:05:00Z' }); }
    if (request.method() === 'DELETE') { delete files[id]; return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
    if (url.searchParams.get('alt') === 'media') return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: files[id].body });
    if (url.pathname.endsWith('/about')) return json({ user: { emailAddress: 'owner@example.com' } });
    return json({ files: Object.values(files).map(f => ({ id: f.id, name: f.name, modifiedTime: '2026-12-26T14:00:00Z' })) });
  });

  await page.goto('/spike/drive/');
  await expect(page.getByRole('heading', { name: 'Drive sign-in test' })).toBeVisible();
  const log = page.locator('#log');

  // A client ID is needed first.
  await page.getByRole('button', { name: 'Sign in (asks for consent)' }).click();
  await expect(log).toContainText('Paste the OAuth client ID first');

  await page.getByLabel('Google OAuth client ID (Web application)').fill('123-abc.apps.googleusercontent.com');
  await page.getByRole('button', { name: 'Sign in (asks for consent)' }).click();
  await expect(log).toContainText('Got a token (sign in with consent). Expires in 3599 s.');
  await expect(log).toContainText('Scope granted: https://www.googleapis.com/auth/drive.appdata');
  await expect(page.locator('#status')).toContainText('Signed in. The token has 59 min');

  // Renewals say what happened.
  await page.getByRole('button', { name: 'Renew without asking' }).click();
  await expect(log).toContainText('Got a token (renew with no prompt)');
  await page.getByRole('button', { name: 'Renew, same account' }).click();
  await expect(log).toContainText('Sign-in answered with an error: interaction_required');

  // Create, list, read, update, check, delete: the whole round.
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(log).toContainText('Created plant-dashboard-spike.json.');
  await page.getByRole('button', { name: 'List' }).click();
  await expect(log).toContainText('Files in the app-data folder: [{"id":"f1"');
  await page.getByRole('button', { name: 'Read' }).click();
  await expect(log).toContainText('Contents: {"n":1}');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(log).toContainText('Updated at 2026-12-26T14:05:00Z.');
  await page.getByRole('button', { name: 'Try it now' }).click();
  await expect(log).toContainText('Token check on app-data: HTTP 200');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(log).toContainText('Deleted.');

  // Only the app-data folder is ever touched, and every call carried a token.
  expect(calls.every(c => c.includes('appDataFolder') || c.includes('/files/f1') || c.includes('/about') || c.includes('uploadType=multipart'))).toBe(true);
  // The page records when it is hidden and shown again: the "foreground only" question.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(log).toContainText('The page is now visible.');
});

test('the test page has its own headers, is not the app shell, and the app links to it from Settings', async ({ page }) => {
  expect(spikeHeader('Content-Security-Policy')).toContain("script-src 'self' https://accounts.google.com");
  expect(spikeHeader('Content-Security-Policy')).toContain('connect-src');
  expect(spikeHeader('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups');
  expect(spikeHeader('Content-Security-Policy')).not.toMatch(/unsafe-/);
  // The app's own policy is untouched.
  expect(headers.split('\n/spike/*')[0]).toContain("script-src 'self'; style-src 'self'");

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const link = page.getByRole('link', { name: 'Drive sign-in test (temporary)' });
  await expect(link).toHaveAttribute('href', '/spike/drive/');
  await link.click();
  await expect(page.getByRole('heading', { name: 'Drive sign-in test' })).toBeVisible();
  await expect(page.getByText('Plant Dashboard', { exact: true })).toHaveCount(0);
});
