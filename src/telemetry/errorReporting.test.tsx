import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forwardEnvelope, type Env } from '../worker/envelope';

const DSN = 'https://abc123@glitchtip.example/7';

/** A fresh copy of the module, built as if `VITE_SENTRY_DSN` were `dsn`. */
async function load(dsn: string | undefined) {
  vi.resetModules();
  vi.stubEnv('VITE_SENTRY_DSN', dsn ?? '');
  return import('./errorReporting');
}

let posted: { url: string; body: string }[];

beforeEach(() => {
  localStorage.clear();
  posted = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    posted.push({ url: String(url), body: String(init?.body ?? '') });
    return new Response('{}', { status: 200 });
  });
});

afterEach(async () => {
  cleanup();
  const Sentry = await import('@sentry/browser');
  await Sentry.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('a build without a DSN', () => {
  it('has no reporting to turn on, whatever is stored', async () => {
    localStorage.setItem('plant-dashboard:error-reporting', 'on');
    const mod = await load(undefined);
    expect(mod.reportingAvailable).toBe(false);
    expect(mod.errorReporting.get()).toBe(false);
    await mod.setErrorReporting(true);
    expect(mod.errorReporting.get()).toBe(false);
    expect(localStorage.getItem('plant-dashboard:error-reporting')).toBe('on'); // untouched
    mod.reportError(new Error('x'));
    expect(posted).toEqual([]);
  });

  it('shows no Settings section', async () => {
    await load(undefined);
    const { default: Section } = await import('./ErrorReportingSection');
    const { container } = render(<Section />);
    expect(container.innerHTML).toBe('');
  });
});

describe('a build with a DSN', () => {
  it('is off until the owner turns it on, and sends nothing meanwhile', async () => {
    const mod = await load(DSN);
    expect(mod.reportingAvailable).toBe(true);
    expect(mod.errorReporting.get()).toBe(false);
    await mod.startErrorReporting();
    mod.reportError(new Error('boom'));
    expect(posted).toEqual([]);
  });

  it('remembers the choice on this device', async () => {
    let mod = await load(DSN);
    await mod.setErrorReporting(true);
    expect(localStorage.getItem('plant-dashboard:error-reporting')).toBe('on');
    mod = await load(DSN);
    expect(mod.errorReporting.get()).toBe(true);
    await mod.setErrorReporting(false);
    expect(localStorage.getItem('plant-dashboard:error-reporting')).toBeNull();
  });

  it('sends an error to the same-origin tunnel with nothing private, and the Worker accepts it', async () => {
    const mod = await load(DSN);
    await mod.setErrorReporting(true);
    const Sentry = await import('@sentry/browser');

    // A message that quotes what the owner typed, and context a default setup would attach.
    Sentry.setUser({ id: 'u1', email: 'owner@example.com', ip_address: '203.0.113.9' });
    Sentry.setTag('plant', 'Tomato');
    Sentry.setExtra('notes', 'Back Forty, ZIP 23219');
    mod.reportError(new Error('Could not save "Brandywine Tomato" in Back Forty'));
    await Sentry.flush(2000);

    expect(posted).toHaveLength(1);
    const { url, body } = posted[0];
    expect(url).toBe('/telemetry/envelope');
    for (const private_ of ['Brandywine', 'Tomato', 'Back Forty', '23219', 'owner@example.com',
      '203.0.113.9', 'localhost']) {
      expect(body).not.toContain(private_);
    }
    expect(body).toContain('"type":"Error"');

    // And what the SDK really produced passes the Worker's checks and is forwarded.
    const send = vi.fn(async () => new Response(null, { status: 200 }));
    const env: Env = { ASSETS: { fetch: async () => new Response('') }, GLITCHTIP_DSN: DSN };
    const response = await forwardEnvelope(
      new Request('https://plants.example/telemetry/envelope', { method: 'POST', body }),
      env,
      send as unknown as typeof fetch,
    );
    expect(response.status).toBe(204);
    expect(send).toHaveBeenCalledOnce();
  });

  it('sends nothing for an uncaught error once turned off again', async () => {
    const mod = await load(DSN);
    await mod.setErrorReporting(true);
    await mod.setErrorReporting(false);
    mod.reportError(new Error('boom'));
    const Sentry = await import('@sentry/browser');
    await Sentry.flush(500);
    expect(posted).toEqual([]);
  });

  it('records no breadcrumbs, sessions or client reports', async () => {
    const mod = await load(DSN);
    await mod.setErrorReporting(true);
    const Sentry = await import('@sentry/browser');
    const options = Sentry.getClient()!.getOptions();
    expect(options.maxBreadcrumbs).toBe(0);
    expect(options.sendClientReports).toBe(false);
    expect(options.tunnel).toBe('/telemetry/envelope');
    expect(Sentry.getClient()!.getOptions().dataCollection).toMatchObject({
      userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false,
      httpBodies: [], stackFrameVariables: false, frameContextLines: 0,
    });
    expect((options.integrations ?? []).map(i => i.name).sort()).toEqual(['Dedupe', 'GlobalHandlers']);
  });
});

describe('scrubEvent', () => {
  it('keeps the error type and the stack, and drops the rest', async () => {
    const { scrubEvent } = await load(DSN);
    const event = scrubEvent({
      type: undefined,
      message: 'tomato',
      user: { email: 'o@example.com' },
      request: { url: 'https://plants.example/plants/42' },
      breadcrumbs: [{ message: 'click on Tomato' }],
      contexts: { device: { model: 'Pixel' } },
      server_name: 'x',
      transaction: '/plants/42',
      exception: {
        values: [{
          type: 'TypeError',
          value: 'Cannot read "Tomato"',
          mechanism: { type: 'onerror', handled: false, data: { url: '/plants/42' } },
          stacktrace: { frames: [{
            filename: 'https://plants.example/assets/index-1.js', function: 'save', lineno: 10, colno: 4,
            vars: { name: 'Tomato' }, context_line: 'const t = "Tomato"', pre_context: ['a'], post_context: ['b'],
          }] },
        }],
      },
    });
    const text = JSON.stringify(event);
    for (const private_ of ['Tomato', 'o@example.com', '/plants/42', 'Pixel']) expect(text).not.toContain(private_);
    expect(event.exception?.values?.[0].type).toBe('TypeError');
    expect(event.exception?.values?.[0].stacktrace?.frames?.[0]).toEqual({
      filename: 'https://plants.example/assets/index-1.js', function: 'save', lineno: 10, colno: 4,
    });
  });
});

describe('the Settings section', () => {
  it('is a checkbox, unchecked at first, that turns reporting on and off', async () => {
    const mod = await load(DSN);
    const { default: Section } = await import('./ErrorReportingSection');
    render(<Section />);
    const box = screen.getByRole('checkbox', { name: /send a report when the app crashes/i }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(screen.getByText(/does not include your plants/i)).toBeTruthy();

    fireEvent.click(box);
    await waitFor(() => expect(box.checked).toBe(true));
    expect(mod.errorReporting.get()).toBe(true);

    await act(async () => fireEvent.click(box));
    await waitFor(() => expect(box.checked).toBe(false));
    expect(localStorage.getItem('plant-dashboard:error-reporting')).toBeNull();
  });
});
