// The checks that need the guide files as they are on main (issue #57): revisions, stamps and
// ids that are never deleted or reused.
import { parse } from 'yaml';
import { REVIEW_SECTIONS } from './constants.ts';

type Raw = Record<string, unknown>;
type Stamp = { revision: number } | null | undefined;
type Section = (typeof REVIEW_SECTIONS)[number];

const FEEDING = ['feederClass', 'maxRate', 'feedingPlan'];
const COMPANIONS = ['companions', 'badNeighbours', 'neighbourNote'];
/** Fields about the record rather than the plant. */
const RECORD = ['revision', 'revisedOn', 'reviews'];
const TYPO_FIELDS = ['description', 'careNotes'];

const sorted = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, child]) => [key, sorted(child)]),
  );
};
const same = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

const omit = (guide: Raw, keys: string[]): Raw =>
  Object.fromEntries(Object.entries(guide).filter(([key]) => !keys.includes(key)));

/** The part of a guide one review stamp covers. The feed interval belongs to feeding. */
function sectionOf(guide: Raw, name: Section): Raw {
  const { feed, ...tasks } = (guide.tasks ?? {}) as Raw;
  const pick = (keys: string[]) => Object.fromEntries(keys.map((key) => [key, guide[key]]));
  if (name === 'feeding') return { ...pick(FEEDING), feed };
  if (name === 'companions') return pick(COMPANIONS);
  return { ...omit(guide, [...RECORD, ...FEEDING, ...COMPANIONS, 'sources']), tasks };
}

function compare(before: Raw, after: Raw, typoOnly: boolean): string[] {
  const errors: string[] = [];
  const content = (guide: Raw) => omit(guide, RECORD);
  const changed = !same(content(before), content(after));
  const exempt =
    typoOnly && changed && same(omit(content(before), TYPO_FIELDS), omit(content(after), TYPO_FIELDS));

  const [was, is] = [before.revision as number, after.revision as number];
  if (changed && !exempt && is !== was + 1) errors.push(`revision: content changed, so must be ${was + 1}`);
  if (!changed && is !== was) errors.push(`revision: content is unchanged, so must stay ${was}`);
  if (String(after.revisedOn) < String(before.revisedOn)) errors.push('revisedOn: earlier than on main');

  for (const name of REVIEW_SECTIONS) {
    const stampOn = (guide: Raw) => (guide.reviews as Record<Section, Stamp> | undefined)?.[name];
    const stamp = stampOn(after);
    if (!stamp) continue;
    if (!same(stamp, stampOn(before))) {
      if (stamp.revision !== is) errors.push(`reviews.${name}: a new stamp is for revision ${is}`);
    } else if (!exempt && !same(sectionOf(before, name), sectionOf(after, name))) {
      errors.push(`reviews.${name}: the section changed, so clear its stamp`);
    }
  }
  return errors;
}

/**
 * Compares the guide files (filename to text) on main with those being built. `typoOnly` excuses
 * a change to description or careNotes from the revision bump.
 */
export function checkGuideHistory(
  base: Record<string, string>,
  head: Record<string, string>,
  { typoOnly = false } = {},
): string[] {
  const errors: string[] = [];
  for (const file of new Set([...Object.keys(base), ...Object.keys(head)])) {
    const report = (message: string) => errors.push(`${file}: ${message}`);
    if (!(file in head)) {
      report('deleted; a guide is retired with a tombstone and its file kept');
      continue;
    }
    const after = parse(head[file]) as Raw;
    const before = file in base ? (parse(base[file]) as Raw) : undefined;
    if ('retired' in after) continue;
    if (!before) {
      if (after.revision !== 1) report('revision: a new guide starts at 1');
    } else if ('retired' in before) {
      report('a retired id cannot be reused');
    } else {
      compare(before, after, typoOnly).forEach(report);
    }
  }
  return errors;
}
