// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { issues, plantGuides } from 'virtual:plant-guides';
import worker from '../../worker';
import { errorBody, ERROR_CODES, meta as metaSchema } from '../../agent/schemas';
import { API_VERSION, type AgentData } from '../../agent/service';
import { openApiDocument, operations } from '../../agent/spec';
import { forgetData } from './data';

// The JSON front of the guides API, through the real Worker entry point (issue #282).
const data: AgentData = { meta: { appVersion: '2026-12-28 (abc1234)', dataVersion: 'eab35d8aa675', builtOn: '2026-12-28' }, guides: plantGuides, issues };
/** A loosely typed answer, read by field in the tests below. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
let assetsAnswer: () => Response;
const assets = { fetch: async (request: Request) => (new URL(request.url).pathname === '/agent/guides.json' ? assetsAnswer() : new Response('<html>the app</html>', { headers: { 'Content-Type': 'text/html' } })) };
const call = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://plants.ernestbaker.me${path}`, init), { ASSETS: assets } as never);
const json = async (path: string, init?: RequestInit) => {
  const response = await call(path, init);
  return { response, body: (await response.json()) as Json };
};

beforeEach(() => {
  forgetData();
  assetsAnswer = () => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
});

describe('where it begins, and what it leaves alone', () => {
  it('shows the API version, the app version and the guides version, in the body and in headers', async () => {
    const { response, body } = await json('/api/v1');
    expect(metaSchema.parse(body)).toMatchObject({ apiVersion: API_VERSION, appVersion: '2026-12-28 (abc1234)', dataVersion: 'eab35d8aa675', guideCount: plantGuides.length });
    expect(response.headers.get('X-API-Version')).toBe('1');
    expect(response.headers.get('X-App-Version')).toBe('2026-12-28 (abc1234)');
  });

  it('leaves the app, other files and other /api paths exactly as they were', async () => {
    for (const path of ['/garden', '/api/other', '/robots.txt', '/']) {
      const response = await call(path);
      expect(await response.text(), path).not.toContain('"apiVersion"');
    }
    expect(await (await call('/garden')).text()).toBe('<html>the app</html>');
  });

  it('says the guides are not available, and asks again next time, when the data file is missing', async () => {
    assetsAnswer = () => new Response('nope', { status: 404 });
    const { response, body } = await json('/api/v1/guides');
    expect(response.status).toBe(503);
    expect(body.error.code).toBe('data_unavailable');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    assetsAnswer = () => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
    expect((await call('/api/v1/guides')).status).toBe(200);
  });
});

describe('asking', () => {
  it('searches, pages by cursor, and reads one guide', async () => {
    const first = await json('/api/v1/guides?query=basil&limit=2');
    expect(first.response.status).toBe(200);
    expect(first.body.items).toHaveLength(2);
    const next = await json(`/api/v1/guides?query=basil&limit=2&cursor=${first.body.nextCursor}`);
    expect(next.body.items[0].id).not.toBe(first.body.items[0].id);
    const guide = await json('/api/v1/guides/african-blue-basil');
    expect(Object.keys(guide.body)).toEqual(['care', 'companions', 'toxicity', 'sources']);
  });

  it('reads one part of a guide: care, companions, toxicity and sources', async () => {
    for (const part of ['care', 'companions', 'toxicity', 'sources']) {
      const { response, body } = await json(`/api/v1/guides/african-blue-basil/${part}`);
      expect(response.status, part).toBe(200);
      expect(body.id).toBe('african-blue-basil');
    }
  });

  it('can be cached, and answers 304 to a revalidation', async () => {
    const first = await call('/api/v1/guides/african-blue-basil/care');
    expect(first.headers.get('Cache-Control')).toContain('public');
    const etag = first.headers.get('ETag')!;
    const again = await call('/api/v1/guides/african-blue-basil/care', { headers: { 'If-None-Match': etag } });
    expect(again.status).toBe(304);
    expect(await again.text()).toBe('');
  });

  it('answers a HEAD with no body', async () => {
    const response = await call('/api/v1/guides', { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });

  it('is open to a browser from anywhere to read, and to nothing else', async () => {
    const preflight = await call('/api/v1/guides', { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect((await call('/api/v1/guides')).headers.get('Access-Control-Allow-Origin')).toBe('*');
    const refused = await json('/api/v1/guides', { method: 'POST', body: '{}' });
    expect(refused.response.status).toBe(405);
    expect(refused.response.headers.get('Allow')).toBe('GET, HEAD, OPTIONS');
    expect(refused.body.error.code).toBe('method_not_allowed');
    for (const method of ['PUT', 'PATCH', 'DELETE']) expect((await call('/api/v1/guides/x', { method })).status).toBe(405);
  });
});

describe('refusing', () => {
  it('names the reason, from the closed list, for each kind of refusal', async () => {
    const cases: [string, number, string][] = [
      ['/api/v1/guides/no-such-plant', 404, 'guide_not_found'],
      ['/api/v1/guides?limit=500', 400, 'invalid_parameter'],
      ['/api/v1/guides?layer=tree', 400, 'invalid_parameter'],
      ['/api/v1/guides?cursor=junk', 400, 'invalid_cursor'],
      ['/api/v1/nothing-here', 404, 'unknown_route'],
      ['/api/v1/guides/african-blue-basil/roots', 404, 'unknown_route'],
    ];
    for (const [path, status, code] of cases) {
      const { response, body } = await json(path);
      expect(response.status, path).toBe(status);
      expect(errorBody.parse(body).error.code, path).toBe(code);
      expect(ERROR_CODES).toContain(code);
    }
  });

  it('refuses a parameter it does not have, instead of quietly ignoring a typo (q for query)', async () => {
    const { response, body } = await json('/api/v1/guides?q=basil');
    expect(response.status).toBe(400);
    expect(body.error.details[0]).toContain('"q" is not a parameter');
    expect(body.error.details[0]).toContain('query');
  });

  it('does not let an address read anything but a guide', async () => {
    for (const path of ['/api/v1/guides/..%2F..%2Fetc', '/api/v1/guides/%E0%A4%A', '/api/v1/guides/a%2Fb']) {
      expect((await call(path)).status, path).toBeGreaterThanOrEqual(400);
    }
  });
});

describe('the OpenAPI document keeps in step with the code', () => {
  const doc = openApiDocument() as { paths: Record<string, { get: { operationId: string; parameters?: { name: string; in: string; required: boolean }[]; responses: Record<string, unknown> } }>; openapi: string; info: { version: string } };

  it('is served, and is what the code builds', async () => {
    const { body } = await json('/api/v1/openapi.json');
    expect(body).toEqual(JSON.parse(JSON.stringify(doc)));
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.info.version).toBe(API_VERSION);
  });

  it('documents every route the code answers, and nothing the code does not', () => {
    const expected = ['/api/v1', '/api/v1/openapi.json', ...operations.map(op => `/api/v1${op.path}`)].sort();
    expect(Object.keys(doc.paths).sort()).toEqual(expected);
  });

  it('documents each parameter an operation takes, as path or query, and which are required', () => {
    for (const op of operations) {
      const documented = doc.paths[`/api/v1${op.path}`].get.parameters!;
      expect(documented.map(p => p.name).sort(), op.id).toEqual(Object.keys(op.input.shape).sort());
      for (const p of documented) expect(p.in === 'path', `${op.id}.${p.name}`).toBe(op.path.includes(`{${p.name}}`));
    }
  });

  it('documents the refusals a route can give', () => {
    for (const op of operations) expect(Object.keys(doc.paths[`/api/v1${op.path}`].get.responses)).toEqual(['200', '400', '404']);
  });

  it('is matched by a real answer for every operation and every guide (the schema says what is sent)', async () => {
    for (const guide of plantGuides) {
      for (const op of operations.filter(o => o.path.includes('{id}'))) {
        const { response, body } = await json(`/api/v1${op.path.replace('{id}', guide.id)}`);
        expect(response.status, `${op.id} ${guide.id}`).toBe(200);
        op.output.parse(body);
      }
    }
    for (const op of operations.filter(o => !o.path.includes('{id}'))) op.output.parse((await json(`/api/v1${op.path}`)).body);
  }, 120_000);
});
