// The Worker entry point (wrangler.jsonc `main`). Most static files are served by Cloudflare without running
// this; it runs for the paths in `assets.run_worker_first`: the telemetry route, and anything that looks like
// a file, so that a file that is not there answers 404 and not the app (issue #188).
import { serveAsset } from './worker/assets';
import { forwardEnvelope, TUNNEL_PATH, type Env } from './worker/envelope';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === TUNNEL_PATH) return forwardEnvelope(request, env);
    return serveAsset(request, env);
  },
};
