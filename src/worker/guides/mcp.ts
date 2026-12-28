// The MCP front of the guides API (issue #282): streamable HTTP at /mcp, on the official SDK. Stateless (a fresh server for each
// request, no session), read-only, and with no sign-in. The tools come from the same table as the JSON routes, and call the
// same service functions (ADR 0009: thin fronts, no logic).
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { INSTRUCTIONS } from '../../agent/instructions';
import { API_VERSION, type AgentData } from '../../agent/service';
import { tools } from '../../agent/spec';
import { CORS, failure } from './rest';

/** A request for a tool is a few hundred bytes. */
export const MAX_BODY_BYTES = 16 * 1024;

export function createServer(data: AgentData) {
  const server = new McpServer({ name: 'plant-dashboard-guides', title: 'Plant Dashboard Plant Guides', version: data.meta.appVersion }, { instructions: `${INSTRUCTIONS}\n(API version ${API_VERSION}, guides ${data.meta.dataVersion}.)` });
  for (const op of tools) {
    server.registerTool(
      op.tool!,
      {
        title: op.summary,
        description: op.description,
        inputSchema: op.input.shape,
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      },
      async args => {
        const outcome = op.run(data, args as Record<string, unknown>);
        if (!outcome.ok) {
          return { isError: true, content: [{ type: 'text' as const, text: JSON.stringify({ error: { code: outcome.code, message: outcome.message, ...(outcome.details && { details: outcome.details }) } }) }] };
        }
        return { content: [{ type: 'text' as const, text: JSON.stringify(outcome.value) }], structuredContent: outcome.value as Record<string, unknown> };
      },
    );
  }
  return server;
}

/** The body, or null if it is larger than the limit. */
async function readLimited(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get('Content-Length'));
  if (declared > MAX_BODY_BYTES) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(await new Blob(chunks as BlobPart[]).arrayBuffer());
}

export async function handleMcp(request: Request, data: AgentData): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  // Stateless: the server never starts a message of its own, so there is no event stream to open and no session to close.
  if (request.method !== 'POST') return failure('method_not_allowed', 'This MCP server takes POST requests only: it keeps no session and opens no stream.', undefined, { Allow: 'POST, OPTIONS' });
  const body = await readLimited(request);
  if (body === null) return failure('request_too_large', `A request is at most ${MAX_BODY_BYTES} bytes.`);
  const forwarded = new Request(request.url, { method: 'POST', headers: request.headers, body });
  const server = createServer(data);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const response = await transport.handleRequest(forwarded);
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(CORS)) headers.set(name, value);
  headers.set('X-API-Version', API_VERSION);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, headers });
}
