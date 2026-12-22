// Opt-in error reports (see docs/error-reporting.md).
//
// Off until the owner of this device turns it on in Settings, and absent altogether from a build
// that has no DSN. Nothing from the Garden is ever sent: only the kind of error and where in the
// app's code it happened. The SDK is loaded on demand, so a device that never opts in never runs it.
import type { ErrorEvent } from '@sentry/browser';
import { signal } from '../pwa/signal';
import { TUNNEL_PATH } from '../worker/envelope';

/** Same origin as the app, so the CSP's `connect-src 'self'` already allows it. Served by src/worker.ts. */
export { TUNNEL_PATH } from '../worker/envelope';

const KEY = 'plant-dashboard:error-reporting';

/** True only in a build made with a DSN (`VITE_SENTRY_DSN`). Without one there is nothing to turn on. */
export const reportingAvailable = Boolean(import.meta.env.VITE_SENTRY_DSN);

function readChoice(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

/** The owner's choice on this device. Off unless they turned it on; never synced or backed up. */
export const errorReporting = signal<boolean>(reportingAvailable && readChoice());

let starting: Promise<void> | undefined;

/**
 * Everything a report may contain is decided here, after the SDK has built it: the error's type and
 * its stack (file, function, line, column), the app's release and the browser SDK's own version.
 * Messages can quote what the owner typed, so they go; so does everything about the page, the
 * visitor and the device.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  for (const key of ['user', 'request', 'breadcrumbs', 'extra', 'tags', 'contexts', 'message',
    'logentry', 'server_name', 'transaction', 'modules', 'debug_meta'] as const) {
    delete (event as unknown as Record<string, unknown>)[key];
  }
  for (const entry of event.exception?.values ?? []) {
    entry.value = '';
    delete entry.mechanism?.data;
    for (const frame of entry.stacktrace?.frames ?? []) {
      for (const noisy of ['vars', 'pre_context', 'context_line', 'post_context'] as const) {
        delete frame[noisy];
      }
    }
  }
  return event;
}

async function start() {
  const Sentry = await import('./sdk');
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    // The Worker route that checks the envelope and forwards it, so the receiver's address is not in the app.
    tunnel: TUNNEL_PATH,
    release: import.meta.env.VITE_RELEASE || undefined,
    environment: import.meta.env.MODE,
    // No default integrations: the defaults record clicks, console output, fetch calls and page
    // URLs as breadcrumbs. Only uncaught errors and unhandled rejections are wanted.
    defaultIntegrations: false,
    integrations: [
      Sentry.globalHandlersIntegration({ onerror: true, onunhandledrejection: true }),
      Sentry.dedupeIntegration(),
    ],
    // SDK 11 replaced `sendDefaultPii` with `dataCollection`, whose defaults collect most things.
    // Every category is switched off by name; the browser SDK reads none of them without the
    // integrations above, so this is the second lock.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    },
    maxBreadcrumbs: 0,
    sendClientReports: false,
    beforeSend: scrubEvent,
  });
}

/** Starts reporting if this device opted in. Called once at launch, before the app renders. */
export function startErrorReporting(): Promise<void> {
  if (!reportingAvailable || !errorReporting.get()) return Promise.resolve();
  starting ??= start().catch(error => {
    // Reporting must never be the reason the app does not open.
    console.warn('Error reporting did not start', error);
  });
  return starting;
}

/** Turns reporting on or off from Settings. Takes effect at once and is remembered on this device. */
export async function setErrorReporting(on: boolean) {
  if (!reportingAvailable) return;
  try {
    if (on) localStorage.setItem(KEY, 'on');
    else localStorage.removeItem(KEY);
  } catch (error) {
    console.warn('Could not save the error reporting choice', error);
  }
  errorReporting.set(on);
  if (on) {
    await startErrorReporting();
  } else {
    starting = undefined;
    const Sentry = await import('./sdk');
    await Sentry.close();
  }
}

/** For a failure the app catches itself (storage that will not open). Does nothing unless opted in. */
export function reportError(error: unknown) {
  if (!errorReporting.get()) return;
  void startErrorReporting().then(async () => {
    const Sentry = await import('./sdk');
    Sentry.captureException(error);
  });
}
