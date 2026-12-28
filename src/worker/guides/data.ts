// The guides, for the Worker: the one file the build writes next to the site (`agent/guides.json`), read through the site's
// own static assets and kept for as long as this copy of the Worker lives. Nothing is fetched from anywhere else.
import type { AgentData } from '../../agent/service';
import type { Env } from '../envelope';

export const DATA_PATH = '/agent/guides.json';

let loaded: Promise<AgentData | null> | undefined;

export function loadData(env: Env, origin: string): Promise<AgentData | null> {
  loaded ??= (async () => {
    try {
      const response = await env.ASSETS.fetch(new Request(`${origin}${DATA_PATH}`));
      if (!response.ok || !(response.headers.get('Content-Type') ?? '').includes('json')) return null;
      const data = (await response.json()) as AgentData;
      return Array.isArray(data.guides) && data.meta?.dataVersion ? data : null;
    } catch {
      return null;
    }
  })().then(found => {
    // A failure is not kept: the next request asks again.
    if (!found) loaded = undefined;
    return found;
  });
  return loaded;
}

/** For tests. */
export const forgetData = () => {
  loaded = undefined;
};
