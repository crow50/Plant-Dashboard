// "For agents" (issue #282, ADR 0009): how a program or an AI agent reads the Plant Guides. Built from the same table as the JSON
// routes and the MCP tools, so it says only what the code does. Public: it needs no Garden and no sign-in.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RULES } from '../agent/instructions';
import type { Operation } from '../agent/spec';

type Spec = typeof import('../agent/spec');

interface Field {
  name: string;
  type: string;
  required: boolean;
  description?: string;
}

const PLAIN: Record<string, string> = { string: 'text', integer: 'whole number', number: 'number', boolean: 'yes or no' };

/** The arguments of an operation, from its JSON Schema. */
function fieldsOf(spec: Spec, op: Operation): Field[] {
  const schema = spec.toolInputSchema(op) as { properties?: Record<string, { type?: string; enum?: string[]; description?: string }>; required?: string[] };
  return Object.entries(schema.properties ?? {}).map(([name, property]) => ({
    name,
    type: property.enum ? property.enum.join(' | ') : (PLAIN[property.type ?? ''] ?? property.type ?? 'text'),
    required: (schema.required ?? []).includes(name),
    description: property.description,
  }));
}

function Arguments({ fields }: { fields: Field[] }) {
  if (fields.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm text-garden-200">
      {fields.map(field => (
        <li key={field.name}>
          <code className="text-garden-100">{field.name}</code> ({field.type}, {field.required ? 'required' : 'optional'}){field.description && `: ${field.description}`}
        </li>
      ))}
    </ul>
  );
}

export default function ForAgentsPage() {
  const [spec, setSpec] = useState<Spec | null>(null);
  const origin = window.location.origin;
  // Loaded when the page is opened: the schema library stays out of the rest of the app.
  useEffect(() => void import('../agent/spec').then(setSpec), []);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6 text-garden-100">
      <Link to="/" className="inline-flex min-h-11 items-center text-sm text-garden-300 underline">
        Back to the app
      </Link>
      <h1 className="text-2xl font-semibold text-white">For agents</h1>
      <p className="text-sm text-garden-200">
        The Plant Guides built into Plant Dashboard can be read by a program or an AI agent. It is public, read-only reference data about garden plants: no sign-in, and nothing about any
        person or Garden.
      </p>
      <p className="text-sm text-garden-300">Version {__APP_VERSION__}. API version 1.</p>

      <section className="card space-y-2 p-4">
        <h2 className="text-lg font-semibold text-white">Rules for using it</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-garden-200">
          {RULES.slice(1).map(rule => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>

      <section className="card space-y-2 p-4">
        <h2 className="text-lg font-semibold text-white">Where it is</h2>
        <ul className="space-y-1 text-sm text-garden-200">
          <li>
            MCP server (streamable HTTP, no session): <code className="break-all text-garden-100">{origin}/mcp</code>
          </li>
          <li>
            JSON API: <code className="break-all text-garden-100">{origin}/api/v1</code>
          </li>
          <li>
            OpenAPI document: <code className="break-all text-garden-100">{origin}/api/v1/openapi.json</code>
          </li>
        </ul>
        <p className="text-sm text-garden-300">
          In Claude Code: <code className="break-all">claude mcp add --transport http plant-guides {origin}/mcp</code>
        </p>
      </section>

      {!spec ? (
        <p role="status" className="text-sm text-garden-300">
          Loading the list of tools…
        </p>
      ) : (
        <>
          <section className="card space-y-3 p-4" aria-label="MCP tools">
            <h2 className="text-lg font-semibold text-white">MCP tools</h2>
            <p className="text-sm text-garden-300">All read-only. Start with search_guides to find a guide id.</p>
            {spec.tools.map(op => (
              <div key={op.tool} className="space-y-1 border-t border-garden-700 pt-3">
                <h3 className="font-mono text-base text-white">{op.tool}</h3>
                <p className="text-sm text-garden-200">{op.description}</p>
                <Arguments fields={fieldsOf(spec, op)} />
              </div>
            ))}
          </section>

          <section className="card space-y-3 p-4" aria-label="JSON routes">
            <h2 className="text-lg font-semibold text-white">JSON routes</h2>
            <p className="text-sm text-garden-300">GET only. Errors have a reason code: {spec.errorCodes.join(', ')}. Lists page by cursor.</p>
            <ul className="space-y-1 text-sm text-garden-200">
              <li>
                <code className="text-garden-100">GET /api/v1</code>: the version and where to look.
              </li>
              {spec.operations.map(op => (
                <li key={op.id}>
                  <code className="break-all text-garden-100">GET /api/v1{op.path}</code>: {op.summary}.
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
