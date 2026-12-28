/// <reference types="node" />
// Checks the built-in Plant Guides and bundles them as `virtual:plant-guides`. A build also
// compares them with main, so a change without a revision bump fails it.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Plugin } from 'vite';
import { checkGuides } from '../src/guides/check.ts';
import { checkGuideHistory } from '../src/guides/history.ts';
import { appVersion } from './appVersion.ts';

const MODULE_ID = 'virtual:plant-guides';
const RESOLVED_ID = `\0${MODULE_ID}`;
const GUIDES_DIR = 'src/data/guides';
const ISSUES_FILE = 'src/data/issues.yaml';

const fail = (errors: string[]) => {
  if (errors.length) throw new Error(`Plant Guide checks failed:\n  ${errors.join('\n  ')}`);
};

export function plantGuides(): Plugin {
  let root = process.cwd();
  let building = false;

  const read = (path: string) => readFileSync(join(root, path), 'utf8');
  const guidePaths = () =>
    readdirSync(join(root, GUIDES_DIR))
      // Editor leftovers such as .fig.yaml.swp, but never a guide file.
      .filter((name) => !name.startsWith('.') || name.endsWith('.yaml'))
      .map((name) => `${GUIDES_DIR}/${name}`);
  const readGuides = () =>
    Object.fromEntries(guidePaths().map((path) => [basename(path), read(path)]));

  const check = () => {
    const { errors, warnings, data } = checkGuides(readGuides(), read(ISSUES_FILE));
    fail(errors);
    return { warnings, data };
  };

  const git = (...args: string[]) => {
    try {
      return execFileSync('git', args, {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch {
      return undefined;
    }
  };

  // CI names the ref, so a checkout without it fails instead of passing unchecked.
  const compareWithMain = (warn: (message: string) => void) => {
    const named = process.env.GUIDE_BASE_REF;
    const ref = named || 'origin/main';
    if (git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`) === undefined) {
      if (named) fail([`cannot read ${ref}`]);
      warn(`Plant Guide revisions were not checked: there is no ${ref}`);
      return;
    }
    const base = git('merge-base', 'HEAD', ref)?.trim() || ref;
    const paths = git('ls-tree', '--name-only', base, '--', `${GUIDES_DIR}/`);
    if (paths === undefined) fail([`cannot list the guides on ${ref}`]);
    const before = Object.fromEntries(
      paths!
        .split('\n')
        .filter(Boolean)
        .map((path) => {
          const text = git('show', `${base}:./${path}`);
          if (text === undefined) fail([`cannot read ${path} on ${ref}`]);
          return [basename(path), text!];
        }),
    );
    fail(
      checkGuideHistory(before, readGuides(), { typoOnly: process.env.GUIDE_TYPO_ONLY === 'true' }),
    );
  };

  return {
    name: 'plant-guides',
    configResolved(config) {
      root = config.root;
      building = config.command === 'build';
    },
    buildStart() {
      if (!building) return;
      for (const warning of check().warnings) this.warn(warning);
      compareWithMain((message) => this.warn(message));
    },
    // The guides, once more, as a file next to the site for the Worker's public API and MCP server (issue #282).
    // It is public reference data and holds nothing about anyone. `dataVersion` changes whenever any guide does.
    generateBundle() {
      if (!building) return;
      const { guides, issues } = check().data;
      const body = JSON.stringify({ guides, issues });
      const dataVersion = createHash('sha256').update(body).digest('hex').slice(0, 12);
      const meta = { appVersion: appVersion(), dataVersion, builtOn: new Date().toISOString().slice(0, 10) };
      this.emitFile({ type: 'asset', fileName: 'agent/guides.json', source: JSON.stringify({ meta, guides, issues }) });
    },
    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return;
      for (const path of [...guidePaths(), ISSUES_FILE]) this.addWatchFile(join(root, path));
      const { guides, retiredGuides, issues } = check().data;
      return Object.entries({ plantGuides: guides, retiredGuides, issues })
        .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};`)
        .join('\n');
    },
  };
}
