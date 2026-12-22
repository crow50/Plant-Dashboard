import { describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { checkGuideHistory } from './history';

const stamp = { by: 'owner', on: '2026-12-01', revision: 1 };
const guide = (over: Record<string, unknown> = {}) => ({
  name: 'Fig',
  lifecycle: 'perennial',
  careNotes: 'Prune in winter.',
  tasks: { water: { everyDays: 3 }, feed: { everyDays: 60 } },
  feederClass: 'light',
  sources: [{ name: 'One' }],
  reviews: { core: null, feeding: null, companions: null },
  revision: 1,
  revisedOn: '2026-12-01',
  ...over,
});
const retired = { retired: { on: '2026-12-14', reason: 'Merged' } };
const bumped = { revision: 2, revisedOn: '2026-12-14' };

const check = (before: object | null, after: object | null, typoOnly = false) => {
  const files = (value: object | null): Record<string, string> =>
    value ? { 'fig.yaml': stringify(value) } : {};
  return checkGuideHistory(files(before), files(after), { typoOnly }).join('\n');
};

describe('a guide compared with main', () => {
  it('starts at revision 1 when new', () => {
    expect(check(null, guide())).toBe('');
    expect(check(null, guide({ revision: 2 }))).toContain('revision');
  });

  it('bumps revision by one when its content changes', () => {
    expect(check(guide(), guide({ name: 'Figs' }))).toContain('revision');
    expect(check(guide(), guide({ name: 'Figs', ...bumped }))).toBe('');
    expect(check(guide(), guide({ name: 'Figs', ...bumped, revision: 3 }))).toContain('revision');
  });

  it('keeps its revision when its content does not change', () => {
    expect(check(guide(), guide())).toBe('');
    expect(check(guide(), guide(bumped))).toContain('revision');
  });

  it('may not move revisedOn backwards', () => {
    const after = guide({ name: 'Figs', revision: 2, revisedOn: '2026-11-30' });
    expect(check(guide(), after)).toContain('revisedOn');
  });

  it('lets a labelled typo fix to description or careNotes skip the bump', () => {
    const typo = guide({ careNotes: 'Prune in Winter.' });
    expect(check(guide(), typo)).toContain('revision');
    expect(check(guide(), typo, true)).toBe('');
    expect(check(guide(), guide({ name: 'Figs' }), true)).toContain('revision');
  });
});

describe('adding toxicity', () => {
  it('clears the core stamp', () => {
    const signed = { reviews: { core: stamp, feeding: null, companions: null } };
    const toxicity = { people: { status: 'none-found' }, pets: { status: 'none-found' } };
    expect(check(guide(signed), guide({ ...signed, ...bumped, toxicity }))).toContain('reviews.core');
  });
});

describe('a stamped section', () => {
  const reviews = (section: string, value: object | null = stamp) => ({
    reviews: { core: null, feeding: null, companions: null, [section]: value },
  });

  it.each([
    ['core', { name: 'Figs' }],
    ['core', { tasks: { water: { everyDays: 9 }, feed: { everyDays: 60 } } }],
    ['feeding', { feederClass: 'heavy' }],
    ['feeding', { tasks: { water: { everyDays: 3 }, feed: { everyDays: 30 } } }],
    ['companions', { neighbourNote: 'Comfrey is fine.' }],
  ])('loses its %s stamp when changed: %o', (section, change) => {
    const before = guide(reviews(section));
    const after = { ...before, ...change, ...bumped };
    expect(check(before, after)).toContain(`reviews.${section}`);
    expect(check(before, { ...after, ...reviews(section, null) })).toBe('');
    expect(check(before, { ...after, ...reviews(section, { ...stamp, revision: 2 }) })).toBe('');
  });

  it('keeps its stamp when another section changes', () => {
    const before = guide(reviews('core'));
    expect(check(before, { ...before, feederClass: 'heavy', ...bumped })).toBe('');
  });

  it('records the revision it is applied to', () => {
    const before = guide(bumped);
    expect(check(before, { ...before, ...reviews('core') })).toContain('reviews.core');
    expect(check(before, { ...before, ...reviews('core', { ...stamp, revision: 2 }) })).toBe('');
  });
});

describe('a guide id', () => {
  it('is never deleted', () => {
    expect(check(guide(), null)).toContain('fig.yaml');
    expect(check(retired, null)).toContain('fig.yaml');
  });

  it('can be retired', () => {
    expect(check(guide(), retired)).toBe('');
  });

  it('is never reused once retired', () => {
    expect(check(retired, guide())).toContain('reused');
  });
});
