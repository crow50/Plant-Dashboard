import type { Env } from '../envelope';

/** What the sync routes need beyond the Worker's own bindings. All are set in Cloudflare, none in the repository. */
export interface SyncEnv extends Env {
  /** Where the library keeps grants, tokens and (encrypted) props. Absent until the namespace is made. */
  OAUTH_KV?: unknown;
  /** The Google OAuth client's ID. Not a secret. */
  GOOGLE_CLIENT_ID?: string;
  /** The Google OAuth client's secret. Set with `wrangler secret put`. */
  GOOGLE_CLIENT_SECRET?: string;
  /**
   * For tests only: a stand-in for Google at this origin (`/auth`, `/token`, `/revoke`). Never set in Cloudflare.
   */
  GOOGLE_TEST_ORIGIN?: string;
}

/** The part of a Worker's execution context that the OAuth library uses. */
export interface Ctx {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}
export const noContext: Ctx = { waitUntil() {}, passThroughOnException() {} };
