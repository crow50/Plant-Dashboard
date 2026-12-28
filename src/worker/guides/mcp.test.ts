// @vitest-environment node
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { issues, plantGuides } from 'virtual:plant-guides';
import worker from '../../worker';
import * as schemas from '../../agent/schemas';
import { withheldFixture } from '../../agent/fixtures';
import type { AgentData } from '../../agent/service';
import { operations, tools, toolInputSchema } from '../../agent/spec';
import { forgetData } from './data';
import { INSTRUCTIONS } from '../../agent/instructions';
import { MAX_BODY_BYTES } from './mcp';

// The MCP front, driven by the official SDK's own client through the real Worker entry point (issue #282).
const data: AgentData = { meta: { appVersion: '2026-12-28 (abc1234)', dataVersion: 'eab35d8aa675', builtOn: '2026-12-28' }, guides: [...plantGuides, withheldFixture(plantGuides[0])], issues };
const assets = { fetch: async (request: Request) => (new URL(request.url).pathname === '/agent/guides.json' ? new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } }) : new Response('<html>the app</html>', { headers: { 'Content-Type': 'text/html' } })) };
const toWorker = (input: string | URL | Request, init?: RequestInit) => worker.fetch(new Request(input, init), { ASSETS: assets } as never);

let client: Client;
beforeEach(async () => {
  forgetData();
  client = new Client({ name: 'test-agent', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL('https://plants.ernestbaker.me/mcp'), { fetch: toWorker as typeof fetch }));
});
afterEach(async () => client.close());

const call = async (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
/** A loosely typed answer, read by field in the tests below. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Answer = any;
const structured = (result: Awaited<ReturnType<typeof call>>) => result.structuredContent as Answer;

describe('meeting the server', () => {
  it('says what it is, its version, and the rules an agent must keep', () => {
    expect(client.getServerVersion()).toMatchObject({ name: 'plant-dashboard-guides', version: '2026-12-28 (abc1234)' });
    const instructions = client.getInstructions()!;
    expect(instructions).toContain(INSTRUCTIONS.split('\n')[0]);
    expect(instructions).toMatch(/API version 1, guides eab35d8aa675/);
    expect(instructions).toMatch(/Never tell anyone a plant is safe/);
    expect(instructions).toMatch(/withheld/);
  });

  it('offers the same tools as the table, and every one is read-only', async () => {
    const { tools: listed } = await client.listTools();
    expect(listed.map(tool => tool.name).sort()).toEqual(tools.map(op => op.tool!).sort());
    for (const tool of listed) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, openWorldHint: false });
      expect(tool.description!.length, tool.name).toBeGreaterThan(40);
    }
  });

  it('describes each tool\'s arguments the way the API describes its parameters', async () => {
    const { tools: listed } = await client.listTools();
    for (const op of tools) {
      const advertised = listed.find(tool => tool.name === op.tool)!.inputSchema as { properties?: Record<string, unknown>; required?: string[] };
      const expected = toolInputSchema(op) as { properties?: Record<string, unknown>; required?: string[] };
      expect(Object.keys(advertised.properties ?? {}).sort(), op.tool!).toEqual(Object.keys(expected.properties ?? {}).sort());
      expect([...(advertised.required ?? [])].sort(), op.tool!).toEqual([...(expected.required ?? [])].sort());
    }
  });

  it('has no tool that writes, deletes or needs a person: nothing but reading', async () => {
    const { tools: listed } = await client.listTools();
    expect(listed.map(tool => tool.name).join(' ')).not.toMatch(/create|update|delete|remove|add|set|write|log|import|export/);
  });
});

describe('using the tools', () => {
  it('searches, and the answer is in the shape the API gives', async () => {
    const result = await call('search_guides', { query: 'blue basil', limit: 3 });
    expect(result.isError).toBeFalsy();
    const body = schemas.searchResult.parse(structured(result));
    expect(body.items[0].name).toBe('African blue basil');
    // The text copy says the same, for a client that reads only text.
    expect(JSON.parse((result.content as { text: string }[])[0].text)).toEqual(structured(result));
  });

  it('reads care, companions, toxicity and sources of a guide', async () => {
    schemas.care.parse(structured(await call('get_guide_care', { id: 'african-blue-basil' })));
    schemas.companions.parse(structured(await call('get_guide_companions', { id: 'african-blue-basil' })));
    schemas.toxicity.parse(structured(await call('get_guide_toxicity', { id: 'african-blue-basil' })));
    schemas.sources.parse(structured(await call('get_guide_sources', { id: 'african-blue-basil' })));
  });

  it('gives the same answer the JSON API gives, for every operation', async () => {
    for (const op of tools) {
      const args = op.path.includes('{id}') ? { id: 'carambola' } : { query: 'lychee' };
      const viaTool = structured(await call(op.tool!, args));
      const outcome = op.run(data, args);
      expect(outcome.ok).toBe(true);
      expect(viaTool).toEqual(JSON.parse(JSON.stringify((outcome as { value: unknown }).value)));
    }
  });

  it('withholds feeding amounts for a guide not reviewed, and says so', async () => {
    const feeding = structured(await call('get_guide_care', { id: 'withheld-fixture' })).feeding;
    expect(feeding).toMatchObject({ reviewed: false, amountsWithheld: true });
    expect(feeding.reason).toMatch(/not been reviewed/);
    expect(JSON.stringify(feeding)).not.toContain('"maxRate"');
    expect(JSON.stringify(feeding)).not.toMatch(/"amount"/);
    expect(feeding.plan[0]).toEqual({ stage: 'vegetative', emphasis: 'balanced', note: 'A note.' });
  });

  it('words toxicity as the app does, never as safe', async () => {
    const toxicity = structured(await call('get_guide_toxicity', { id: 'carambola' }));
    expect(toxicity.people.status).toBe('reported');
    expect(toxicity.confirmIdentity).toBe('Make sure you know exactly which plant you have.');
    expect(JSON.stringify(toxicity)).not.toMatch(/\b(?:non|not)[\s-]+toxic\b|\bharmless\b/i);
  });

  it('refuses an unknown guide as an error the agent can read, with the reason code', async () => {
    const result = await call('get_guide_care', { id: 'no-such-plant' });
    expect(result.isError).toBe(true);
    expect(JSON.parse((result.content as { text: string }[])[0].text)).toMatchObject({ error: { code: 'guide_not_found' } });
  });

  it('refuses arguments that are not valid', async () => {
    await expect(call('search_guides', { limit: 500 })).resolves.toMatchObject({ isError: true });
    await expect(call('get_guide_care', {})).resolves.toMatchObject({ isError: true });
  });

  it('covers the API\'s routes: each operation with a tool is there, and the rest are the API\'s alone', () => {
    expect(operations.filter(op => op.tool === null).map(op => op.id)).toEqual(['getGuide']);
  });
});

describe('the endpoint itself', () => {
  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    toWorker('https://plants.ernestbaker.me/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers }, body });

  it('refuses a request that is too large, before reading it all', async () => {
    const response = await post('x'.repeat(MAX_BODY_BYTES + 1));
    expect(response.status).toBe(413);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe('request_too_large');
    const declared = await post('{}', { 'Content-Length': String(MAX_BODY_BYTES + 1) });
    expect(declared.status).toBe(413);
  });

  it('answers bad JSON as a protocol error, not a crash', async () => {
    const response = await post('{not json');
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
  });

  it('keeps no session: nothing to open, and nothing left from one request to the next', async () => {
    const get = await toWorker('https://plants.ernestbaker.me/mcp', { headers: { Accept: 'text/event-stream' } });
    expect(get.status).toBe(405);
    const first = await post(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    expect(first.headers.get('mcp-session-id')).toBeNull();
  });

  it('is open to browser-based clients, and says nothing is cached', async () => {
    const preflight = await toWorker('https://plants.ernestbaker.me/mcp', { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe('*');
    const response = await post(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }));
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-API-Version')).toBe('1');
  });
});
