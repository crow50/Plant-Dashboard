// The Worker entry point (wrangler.jsonc `main`). Most static files are served by Cloudflare without running
// this; it runs for the paths in `assets.run_worker_first`: the telemetry route, the Drive sync sign-in (issue
// #84), and anything that looks like a file, so that a file that is not there answers 404 and not the app (issue #188).
import { serveAsset } from './worker/assets';
import { forwardEnvelope, TUNNEL_PATH } from './worker/envelope';
import { handleSync } from './worker/sync';
import { noContext, type Ctx, type SyncEnv } from './worker/sync/env';

export default {
  async fetch(request: Request, env: SyncEnv, ctx: Ctx = noContext): Promise<Response> {
    if (new URL(request.url).pathname === TUNNEL_PATH) return forwardEnvelope(request, env);
    return (await handleSync(request, env, ctx)) ?? serveAsset(request, env);
  },
};
