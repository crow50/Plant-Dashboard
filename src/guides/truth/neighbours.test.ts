import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { discover } from './discover.ts';
import type { LoadConfig } from './files.ts';
import { neighbourInput, type NeighbourGuide } from './neighbours.ts';

const config = parse(readFileSync('src/data/claims/truth.config.yaml', 'utf8')) as LoadConfig;
const source = (name: string, host: string) => ({ name, url: `https://${host}/x` });

describe('neighbour records', () => {
  const guides: Record<string, NeighbourGuide> = {
    basil: {
      sources: [source('UF', 'ask.ifas.ufl.edu'), source('PSU', 'extension.psu.edu')],
      companions: [{ guideId: 'tomato', sources: ['UF', 'PSU'] }],
      otherNeighbours: [{ name: 'Rue', role: 'bad', sources: ['PSU'] }],
    },
    tomato: { sources: [source('Blog', 'example.com')], badNeighbours: [{ guideId: 'basil', sources: ['Blog'] }] },
  };

  it('asks once about a pair listed from both sides, with every source that speaks', () => {
    const result = discover(neighbourInput(guides, config));
    expect(result.objects.map(o => o.id)).toEqual(['basil+other:Rue', 'basil+tomato']);
    const pair = result.objects[1];
    expect(pair.pick).toBe('good');
    expect(pair.voters.map(v => v.value).sort()).toEqual(['bad', 'good', 'good']);
    expect(result.objects[0].flags).toContain('single-source');
  });

  it('scores every neighbour in the built-in guides', () => {
    const all = Object.fromEntries(
      readdirSync('src/data/guides').map(f => [f.replace('.yaml', ''), parse(readFileSync(`src/data/guides/${f}`, 'utf8')) as NeighbourGuide]),
    );
    const result = discover(neighbourInput(all, config));
    expect(result.objects.length).toBeGreaterThan(100);
    expect(result.converged).toBe(true);
  });
});
