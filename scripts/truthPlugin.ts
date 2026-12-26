/// <reference types="node" />
// Bundles what truth finding wants a reviewer to look at, as `virtual:guide-checks` (issue #106).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { reviews } from '../src/guides/truth/review.ts';

const MODULE_ID = 'virtual:guide-checks';
const RESOLVED_ID = `\0${MODULE_ID}`;

export function guideChecks(): Plugin {
  let root = process.cwd();
  return {
    name: 'guide-checks',
    configResolved(config) {
      root = config.root;
    },
    resolveId: id => (id === MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return;
      const names = (dir: string, end: string) =>
        readdirSync(join(root, dir))
          .filter(name => name.endsWith(end))
          .map(name => name.slice(0, -end.length))
          .sort();
      const read = (path: string) => {
        this.addWatchFile(join(root, path));
        return readFileSync(join(root, path), 'utf8');
      };
      const guides = names('src/data/guides', '.yaml').filter(slug => !/^retired:/m.test(read(`src/data/guides/${slug}.yaml`)));
      const claimed = names('src/data/claims', '.claims.yaml').filter(slug => guides.includes(slug));
      return `export const guideChecks = ${JSON.stringify(reviews(guides, claimed, read))};`;
    },
  };
}
