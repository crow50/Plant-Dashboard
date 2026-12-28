// Which requests are the guides API's and the MCP server's (issue #282), and the guard that leaves everything else alone.
import type { Env } from '../envelope';
import { loadData } from './data';
import { handleMcp } from './mcp';
import { BASE, failure, handleRest } from './rest';

export const isGuidesPath = (pathname: string) => pathname === BASE || pathname.startsWith(`${BASE}/`) || pathname === '/mcp' || pathname === '/mcp/';

/** The response for a guides request, or null when the request is not one. */
export async function handleGuides(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  if (!isGuidesPath(url.pathname)) return null;
  const data = await loadData(env, url.origin);
  if (!data) return failure('data_unavailable', 'The guides could not be read just now. Try again in a moment.');
  return url.pathname.startsWith('/mcp') ? handleMcp(request, data) : handleRest(request, data);
}
