// Runs truth finding for one guide (issue #106): `npm run truth -- blueberry`.
// Reads src/data/claims/<guide>.claims.yaml and truth.config.yaml, writes <guide>.result.json beside them and
// docs/guides/truth/<guide>.md. Then `npm run truth:prov -- <guide>` writes the PROV-JSON.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadInput } from '../../src/guides/truth/files.ts';
import { discover } from '../../src/guides/truth/discover.ts';
import { report, roundResult } from '../../src/guides/truth/report.ts';

const guide = process.argv[2];
if (!guide || !/^[a-z0-9-]+$/.test(guide)) {
  console.error('Usage: npm run truth -- <guide slug>');
  process.exit(1);
}

const claimsFile = `src/data/claims/${guide}.claims.yaml`;
if (!existsSync(claimsFile)) {
  const known = readdirSync('src/data/claims')
    .filter(name => name.endsWith('.claims.yaml'))
    .map(name => name.replace('.claims.yaml', ''));
  console.error(`No claims for "${guide}" (${claimsFile}). Guides with claims: ${known.join(', ') || 'none'}.`);
  process.exit(1);
}

const read = (path: string) => readFileSync(path, 'utf8');
const { input } = loadInput(guide, read);
const result = roundResult(discover(input));
// The expanded input travels with the result, so the PROV writer reads one file and never works it out again.
writeFileSync(`src/data/claims/${guide}.result.json`, JSON.stringify({ ...result, input: { sources: input.sources, claims: input.claims } }, null, 2) + '\n');
writeFileSync(
  `docs/guides/truth/${guide}.md`,
  report({ guide, config: input.config, sources: input.sources, claims: input.claims, result }),
);
const flagged = result.objects.filter(o => o.flags.length).length;
console.log(`${guide}: ${result.objects.length} fields, ${flagged} flagged, ${result.converged ? 'settled' : 'did not settle'} in ${result.rounds} rounds.`);
