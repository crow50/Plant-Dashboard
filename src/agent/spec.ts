// The one table that says what the guides API and the MCP server can do (issue #282, ADR 0009). The JSON routes, the MCP tools,
// the OpenAPI document and the "For agents" page are all made from it, so none can say something the code does not do.
import { z } from 'zod';
import { LAYERS, USES } from '../guides/constants';
import * as out from './schemas';
import { API_VERSION, getCare, getCompanions, getGuide, getSources, getToxicity, MAX_LIMIT, searchGuides, DEFAULT_LIMIT, type AgentData, type Outcome } from './service';

const id = z.string().min(1).describe('The guide id, such as "african-blue-basil". Found with search.');

export interface Operation {
  /** The OpenAPI operationId. */
  id: string;
  /** The MCP tool name, or null when the operation is the API's only. */
  tool: string | null;
  /** Under /api/v1. `{id}` is a path parameter. */
  path: string;
  summary: string;
  /** Written for an agent that has only this to go on. */
  description: string;
  input: z.ZodObject;
  output: z.ZodType;
  run: (data: AgentData, input: Record<string, unknown>) => Outcome<unknown>;
}

const readOnly = 'Read-only and public: it needs no sign-in and changes nothing.';

export const operations: Operation[] = [
  {
    id: 'searchGuides',
    tool: 'search_guides',
    path: '/guides',
    summary: 'Search the Plant Guides',
    description: `Find Plant Guides by words from the name (best match first), narrowed by layer or use. Returns short summaries and a cursor for the next page. Use the "id" of a result with the other tools. ${readOnly}`,
    input: z.object({
      query: z.string().max(100).optional().describe('Words to find, all of which must match, such as "blue basil". Leave out to list every guide.'),
      layer: z.enum(LAYERS).optional().describe('Only this layer of a food forest, such as "shrub" or "fungus".'),
      use: z.enum(USES).optional().describe('Only guides with this use, such as "herb" or "fruit".'),
      limit: z.number().int().min(1).max(MAX_LIMIT).optional().describe(`How many to return, up to ${MAX_LIMIT}. Default ${DEFAULT_LIMIT}.`),
      cursor: z.string().optional().describe('The nextCursor of the previous page.'),
    }),
    output: out.searchResult,
    run: (data, input) => searchGuides(data, input),
  },
  {
    id: 'getGuide',
    tool: null,
    path: '/guides/{id}',
    summary: 'Read a whole guide',
    description: `Everything in one guide: care, companions, toxicity and sources. ${readOnly}`,
    input: z.object({ id }),
    output: out.guide,
    run: (data, input) => getGuide(data, String(input.id)),
  },
  {
    id: 'getGuideCare',
    tool: 'get_guide_care',
    path: '/guides/{id}/care',
    summary: "Read a guide's care facts",
    description: `The care facts of one plant: what it is, sun, soil pH, spacing, hardiness zones, the minimum temperature it takes, the care schedule (watering, feeding, harvest and inspection intervals), when and how to plant it, harvest, pests and diseases, and feeding. Feeding amounts are left out unless a person has reviewed the feeding section; the answer says so. Also says which sections a person has reviewed. ${readOnly}`,
    input: z.object({ id }),
    output: out.care,
    run: (data, input) => getCare(data, String(input.id)),
  },
  {
    id: 'getGuideCompanions',
    tool: 'get_guide_companions',
    path: '/guides/{id}/companions',
    summary: "Read a guide's good and bad neighbours",
    description: `Which plants grow well beside this one and which to keep apart, each with a reason and how well the evidence is known (documented, weak or folk). ${readOnly}`,
    input: z.object({ id }),
    output: out.companions,
    run: (data, input) => getCompanions(data, String(input.id)),
  },
  {
    id: 'getGuideToxicity',
    tool: 'get_guide_toxicity',
    path: '/guides/{id}/toxicity',
    summary: "Read a guide's toxicity",
    description: `What the guide's sources report about this plant being toxic to people and to pets. "none-found" means the sources report nothing, which is never a guarantee: do not tell anyone a plant is safe. Repeat the "statements" as they are, and tell the person to be sure which plant they have. ${readOnly}`,
    input: z.object({ id }),
    output: out.toxicity,
    run: (data, input) => getToxicity(data, String(input.id)),
  },
  {
    id: 'getGuideSources',
    tool: 'get_guide_sources',
    path: '/guides/{id}/sources',
    summary: "Read a guide's sources and review status",
    description: `Where the guide's facts came from (name, link, date read, and how much the source is trusted) and which of its three sections (facts, feeding, companions) a person has reviewed. A fact in a section that is not reviewed was drafted from these sources and not yet checked. ${readOnly}`,
    input: z.object({ id }),
    output: out.sources,
    run: (data, input) => getSources(data, String(input.id)),
  },
];

export const tools = operations.filter(op => op.tool !== null);

/** The reasons a request is refused, for the "For agents" page. */
export const errorCodes = out.ERROR_CODES;

/** The JSON Schema for a tool's arguments, as the MCP server advertises it. */
export const toolInputSchema = (op: Operation) => z.toJSONSchema(op.input, { target: 'draft-7' });

const schemaOf = (schema: z.ZodType) => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { target: 'draft-2020-12' }) as Record<string, unknown>;
  return rest;
};

/** The OpenAPI 3.1 document, made from the table above. */
export function openApiDocument(): Record<string, unknown> {
  const parameters = (op: Operation) =>
    Object.entries(op.input.shape).map(([name, field]) => ({
      name,
      in: op.path.includes(`{${name}}`) ? 'path' : 'query',
      required: op.path.includes(`{${name}}`) || !(field as z.ZodType).safeParse(undefined).success,
      description: (field as z.ZodType).description,
      schema: schemaOf(field as z.ZodType),
    }));
  const error = (description: string) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });
  const headers = { 'X-API-Version': { schema: { type: 'string' }, description: 'The version of this API.' }, 'X-App-Version': { schema: { type: 'string' }, description: 'The version of the app that serves it.' } };

  return {
    openapi: '3.1.0',
    info: {
      title: 'Plant Dashboard Plant Guides API',
      version: API_VERSION,
      description:
        'Public, read-only reference data: the Plant Guides built into Plant Dashboard. No sign-in, and nothing about any person. Feeding amounts are withheld until a person has reviewed the feeding section, and toxicity is worded so that no plant is ever called safe. An MCP server on the same code is at /mcp.',
    },
    servers: [{ url: '/' }],
    paths: {
      '/api/v1': { get: { operationId: 'getInfo', summary: 'The version and where to find things', responses: { '200': { description: 'The version.', headers, content: { 'application/json': { schema: schemaOf(out.meta) } } } } } },
      '/api/v1/openapi.json': { get: { operationId: 'getOpenApi', summary: 'This document', responses: { '200': { description: 'The OpenAPI document.', content: { 'application/json': { schema: { type: 'object' } } } } } } },
      ...Object.fromEntries(
        operations.map(op => [
          `/api/v1${op.path}`,
          {
            get: {
              operationId: op.id,
              summary: op.summary,
              description: op.description,
              parameters: parameters(op),
              responses: {
                '200': { description: 'The answer.', headers, content: { 'application/json': { schema: schemaOf(op.output) } } },
                '400': error('A parameter is not valid (invalid_parameter, invalid_cursor).'),
                '404': error('No such guide (guide_not_found).'),
              },
            },
          },
        ]),
      ),
    },
    components: { schemas: { Error: schemaOf(out.errorBody) } },
  };
}
