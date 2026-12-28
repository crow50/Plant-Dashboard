// The JSON front of the guides API (issue #282): /api/v1. It turns a request into a call on the service layer and the
// answer into JSON. It holds no logic of its own: what each route does is in `agent/spec.ts` and `agent/service.ts`.
import { ERROR_CODES, type ErrorCode } from '../../agent/schemas';
import { API_VERSION, meta, type AgentData } from '../../agent/service';
import { openApiDocument, operations, type Operation } from '../../agent/spec';

export const BASE = '/api/v1';

const STATUS: Record<ErrorCode, number> = {
  guide_not_found: 404,
  invalid_parameter: 400,
  invalid_cursor: 400,
  unknown_route: 404,
  method_not_allowed: 405,
  request_too_large: 413,
  invalid_request: 400,
  data_unavailable: 503,
};
// Every reason has a status: a new one added to the list without one fails the build.
for (const code of ERROR_CODES) if (!(code in STATUS)) throw new Error(`no status for ${code}`);

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, accept, mcp-protocol-version, mcp-session-id',
  'Access-Control-Expose-Headers': 'x-api-version, x-app-version, etag',
  'Access-Control-Max-Age': '86400',
};

const common = (data: AgentData | null): Record<string, string> => ({
  ...CORS,
  'X-Content-Type-Options': 'nosniff',
  'X-API-Version': API_VERSION,
  ...(data && { 'X-App-Version': data.meta.appVersion }),
});

export function failure(code: ErrorCode, message: string, details?: string[], extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: { code, message, ...(details && { details }) } }), {
    status: STATUS[code],
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...common(null), ...extra },
  });
}

function answer(request: Request, data: AgentData, body: unknown): Response {
  const etag = `W/"${data.meta.dataVersion}"`;
  const headers = { ...common(data), ETag: etag, 'Cache-Control': 'public, max-age=300, s-maxage=3600' };
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(body), { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}

/** `/guides/{id}/care` as a pattern, with `id` captured. */
const pattern = (path: string) => new RegExp(`^${path.replace(/\{(\w+)\}/g, '(?<$1>[^/]+)')}$`);
const routes = operations.map(op => ({ op, pattern: pattern(op.path) }));

/** The query string as the operation's input. A name the operation does not take is refused, so a typo does not quietly list everything. */
function inputOf(op: Operation, params: Record<string, string>, query: URLSearchParams): { input: Record<string, unknown> } | { problems: string[] } {
  const known = Object.keys(op.input.shape);
  const problems: string[] = [];
  const input: Record<string, unknown> = { ...params };
  for (const [name, value] of query) {
    if (!known.includes(name) || name in params) problems.push(`"${name}" is not a parameter of this route; it takes: ${known.filter(n => !(n in params)).join(', ') || 'none'}`);
    else input[name] = name === 'limit' ? Number(value) : value;
  }
  return problems.length ? { problems } : { input };
}

export function handleRest(request: Request, data: AgentData): Response {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: common(data) });
  if (request.method !== 'GET' && request.method !== 'HEAD') return failure('method_not_allowed', 'This API only answers GET (and HEAD).', undefined, { Allow: 'GET, HEAD, OPTIONS' });

  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  const rest = path.slice(BASE.length) || '/';
  if (rest === '/') return answer(request, data, meta(data));
  if (rest === '/openapi.json') return answer(request, data, openApiDocument());

  for (const { op, pattern: matches } of routes) {
    const found = matches.exec(rest);
    if (!found) continue;
    let params: Record<string, string>;
    try {
      params = Object.fromEntries(Object.entries(found.groups ?? {}).map(([name, value]) => [name, decodeURIComponent(value)]));
    } catch {
      return failure('invalid_parameter', 'The address is not valid.');
    }
    const read = inputOf(op, params, new URL(request.url).searchParams);
    if ('problems' in read) return failure('invalid_parameter', 'A parameter is not valid.', read.problems);
    const outcome = op.run(data, read.input);
    return outcome.ok ? answer(request, data, outcome.value) : failure(outcome.code, outcome.message, outcome.details);
  }
  return failure('unknown_route', `There is nothing at ${path}. GET ${BASE} lists where to look.`);
}
