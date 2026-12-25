// The report a truth finding run leaves for the reviewer (issue #106). Pure: a result in, Markdown out.
import type { Claim, Config, FieldResult, Flag, Result, Source, Value } from './discover.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Six decimals, so a result reads the same on every machine. */
export const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

export function roundResult(result: Result): Result {
  const r = (n: number | undefined) => (n === undefined ? undefined : round6(n));
  return {
    ...result,
    sources: result.sources.map(s => ({ ...s, prior: round6(s.prior), reliability: round6(s.reliability), weight: round6(s.weight) })),
    objects: result.objects.map(o => ({
      ...o,
      ...(o.support !== undefined && { support: r(o.support) }),
      ...(o.spread !== undefined && { spread: r(o.spread) }),
      voters: o.voters.map(v => ({ ...v, weight: round6(v.weight) })),
    })),
  };
}

export function show(value: Value | undefined, unit?: string): string {
  if (value === undefined) return 'none';
  if (Array.isArray(value)) return value.map(m => MONTHS[m - 1]).join(', ');
  const text = typeof value === 'number' ? String(round6(value)) : value;
  return unit && typeof value === 'number' ? `${text} ${unit}` : text;
}

const FLAG_TEXT: Record<Flag, string> = {
  'no-source': 'no source speaks to it',
  'single-source': 'only one source',
  'low-support': 'low support',
  'differs-from-guide': 'the guide differs from the pick',
  tied: 'a tie',
};

const pct = (n: number) => `${Math.round(n * 100)}%`;
const cell = (text: string) => text.replace(/\|/g, '\\|');

export interface ReportInput {
  guide: string;
  config: Config;
  sources: Source[];
  claims: Claim[];
  result: Result;
}

export function report({ guide, config, sources, claims, result }: ReportInput): string {
  const nameOf = (id: string) => sources.find(s => s.id === id)?.name ?? id;
  const flagged = result.objects.filter(o => o.flags.length > 0);
  const lines: string[] = [];
  const out = (line = '') => lines.push(line);

  out(`# ${guide}: truth finding report`);
  out();
  out(`Made by \`npm run truth -- ${guide}\` from \`src/data/claims/${guide}.claims.yaml\` and \`src/data/claims/truth.config.yaml\`. Do not edit it by hand: run it again.`);
  out('It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).');
  out();
  out(`${result.objects.length} fields, ${flagged.length} flagged. ${result.converged ? `Settled after ${result.rounds} rounds.` : `Did not settle in ${result.rounds} rounds.`}`);
  out();

  out('## Fields');
  out();
  out('| Field | Guide | Pick | Support | Agree | Differ | Flags |');
  out('|---|---|---|---|---|---|---|');
  for (const o of result.objects) {
    // A source that restates another is listed with it, since the two are one vote.
    const withCopies = (id: string) => [id, ...o.merged.filter(m => m.into === id).map(m => `${m.source} (restates ${id})`)];
    const agree = o.voters.filter(v => v.agrees).flatMap(v => withCopies(v.source));
    const differ = o.voters.filter(v => !v.agrees).flatMap(v => withCopies(v.source).map((id, i) => (i === 0 ? `${id} (${show(v.value, o.unit)})` : id)));
    out(
      `| ${cell(o.id)} | ${cell(show(o.guideValue, o.unit))} | ${cell(show(o.pick, o.unit))} | ${o.support === undefined ? '' : pct(o.support)} | ${agree.join(', ')} | ${cell(differ.join(', '))} | ${o.flags.map(f => FLAG_TEXT[f]).join('; ')} |`,
    );
  }
  out();

  out('## Flagged fields, for the reviewer first');
  out();
  if (flagged.length === 0) out('None.');
  for (const o of flagged) {
    out(`### ${o.id}`);
    out();
    out(`Guide: ${show(o.guideValue, o.unit)}. Pick: ${show(o.pick, o.unit)}. ${o.flags.map(f => FLAG_TEXT[f]).join('; ')}.`);
    out();
    for (const v of o.voters) {
      const c = claims.find(x => x.source === v.source && x.object === o.id);
      out(`- **${nameOf(v.source)}** says ${show(v.value, o.unit)}${v.agrees ? '' : ' (differs)'}, weight ${round6(v.weight)}.${c?.evidence ? ` ${c.evidence}.` : ''}${c?.quote ? ` “${c.quote}”` : ''}${c?.note ? ` Note: ${c.note}` : ''}`);
    }
    for (const m of o.merged) out(`- ${nameOf(m.source)} restates ${nameOf(m.into)}, so counted as one vote.`);
    if (o.voters.length === 0) out('- Nothing to compare: the value in the guide rests on no recorded source.');
    out();
  }

  out('## Sources after the run');
  out();
  out('A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.');
  out();
  out('| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |');
  out('|---|---|---|---|---|---|---|');
  for (const s of result.sources) out(`| ${cell(nameOf(s.id))} | ${s.tier} | ${s.regionFit} | ${round6(s.prior)} | ${s.reliability} | ${s.weight} | ${s.counted} |`);
  out();

  out('## How to read it');
  out();
  out('- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.');
  out(`- **Support** is the share of the weight that agrees with the pick. Numbers within ${pct(config.thresholds.numberTolerance)} of the pick agree.`);
  out(`- **Flags:** support under ${pct(config.thresholds.lowSupport)}, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in \`truth.config.yaml\`.`);
  out('- A source that restates another (declared by hand in the claims file) counts once where both speak.');
  out('- The picks are not the guide. A person decides what the guide says and sets the stamp.');
  return lines.join('\n') + '\n';
}

export const byFlag = (result: Result, flag: Flag): FieldResult[] => result.objects.filter(o => o.flags.includes(flag));
