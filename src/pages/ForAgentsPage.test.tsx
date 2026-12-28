import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RULES } from '../agent/instructions';
import { errorCodes, operations, tools } from '../agent/spec';
import ForAgentsPage from './ForAgentsPage';

afterEach(cleanup);

// No store, no Garden: the page is public and about no one's data.
const show = async () => {
  render(
    <MemoryRouter>
      <ForAgentsPage />
    </MemoryRouter>,
  );
  await screen.findByRole('region', { name: 'MCP tools' });
};

describe('the For agents page', () => {
  it('opens with no Garden and no store, shows the versions, and says where the server is', async () => {
    await show();
    expect(screen.getByRole('heading', { level: 1, name: 'For agents' })).toBeTruthy();
    expect(screen.getByText(/Version .*API version 1\./)).toBeTruthy();
    expect(document.body.textContent).toContain(`${window.location.origin}/mcp`);
    expect(document.body.textContent).toContain(`${window.location.origin}/api/v1/openapi.json`);
    expect(document.body.textContent).toContain('claude mcp add --transport http plant-guides');
  });

  it('lists every MCP tool the server offers, with its arguments, from the same table', async () => {
    await show();
    const section = screen.getByRole('region', { name: 'MCP tools' });
    for (const op of tools) {
      expect(within(section).getByRole('heading', { level: 3, name: op.tool! })).toBeTruthy();
      expect(section.textContent).toContain(op.description.slice(0, 60));
    }
    expect(within(section).getAllByRole('heading', { level: 3 })).toHaveLength(tools.length);
    expect(section.textContent).toMatch(/query \(text, optional\)/);
    expect(section.textContent).toMatch(/id \(text, required\)/);
  });

  it('lists every JSON route, and the reasons a request is refused', async () => {
    await show();
    const routes = screen.getByRole('region', { name: 'JSON routes' });
    for (const op of operations) expect(routes.textContent).toContain(`GET /api/v1${op.path}`);
    for (const code of errorCodes) expect(routes.textContent).toContain(code);
  });

  it('states the rules an agent must keep: no feeding amounts made up, no plant called safe, say what is reviewed', async () => {
    await show();
    const text = document.body.textContent!;
    for (const rule of RULES.slice(1)) expect(text).toContain(rule);
    expect(text).toMatch(/Never tell anyone a plant is safe/);
    expect(text).toMatch(/Feeding amounts are withheld/);
  });
});
