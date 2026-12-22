// The Worker entry point (wrangler.jsonc `main`). Static files are served by Cloudflare without
// running this; only the paths in `assets.run_worker_first` reach it.
import { forwardEnvelope, TUNNEL_PATH, type Env } from './worker/envelope';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === TUNNEL_PATH) return forwardEnvelope(request, env);
    return env.ASSETS.fetch(request);
  },
};
