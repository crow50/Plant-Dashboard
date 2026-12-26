import { describe, expect, it } from 'vitest';
import { checkGuides } from './check';

const ISSUES = `
root-rot:
  name: Root rot
  kind: disease
  description: Roots decay in wet soil.
  prevention: Plant where water drains.
`;

/** A built-in guide without the toxicity every one must have (issue #128). */
const BARE = `
name: Fig
lifecycle: perennial
layer: understory
uses: [fruit]
tasks:
  water: { everyDays: 3 }
sources:
  - name: One
reviews: { core: null, feeding: null, companions: null }
revision: 1
revisedOn: 2026-12-14
`;

/** The least a built-in guide may hold. */
const MINIMAL = `${BARE}toxicity:
  people: { status: none-found }
  pets: { status: none-found }
`;

const check = (guides: Record<string, string>, issues = ISSUES) => {
  const files = Object.fromEntries(Object.entries(guides).map(([id, text]) => [`${id}.yaml`, text]));
  return checkGuides(files, issues);
};
const errorsOf = (guide: string) => check({ fig: guide }).errors.join('\n');

describe('a built-in guide file', () => {
  it('is bundled under the id its filename gives', () => {
    const { errors, data } = check({ fig: MINIMAL });
    expect(errors).toEqual([]);
    expect(data.guides).toMatchObject([{ id: 'fig', name: 'Fig', revisedOn: '2026-12-14' }]);
  });

  it.each(['name', 'lifecycle', 'layer', 'uses', 'tasks', 'sources', 'reviews', 'revision', 'revisedOn'])(
    'must have %s',
    (field) => {
      const without = MINIMAL.replace(new RegExp(`^${field}:.*(\\n  .*)*\\n`, 'm'), '');
      expect(errorsOf(without)).toContain(`fig.yaml: ${field}`);
    },
  );

  it('rejects a key the schema does not know', () => {
    expect(errorsOf(`${MINIMAL}maxTempF: 90\n`)).toContain('maxTempF');
  });

  it('rejects a value outside a fixed list', () => {
    expect(errorsOf(MINIMAL.replace('[fruit]', '[fruits]'))).toContain('fig.yaml: uses.0');
  });

  it('needs at least one Task default', () => {
    expect(errorsOf(MINIMAL.replace(/tasks:\n.*\n/, 'tasks: {}\n'))).toContain('fig.yaml: tasks');
  });

  it('may pause a Task kind in a Stage', () => {
    const paused = MINIMAL.replace('  water: { everyDays: 3 }\n', '  water: { everyDays: 3 }\n  feed: { everyDays: 30, pausedStages: [dormant] }\n');
    expect(errorsOf(paused)).toBe('');
  });

  it('rejects a Stage that is both paused and given an interval', () => {
    const both = MINIMAL.replace(
      '  water: { everyDays: 3 }\n',
      '  water: { everyDays: 3 }\n  feed: { everyDays: 30, pausedStages: [dormant], byStage: { dormant: 60 } }\n',
    );
    expect(errorsOf(both)).toContain('fig.yaml: tasks.feed');
  });

  it('is reported by name when it is not YAML', () => {
    expect(errorsOf('name: [')).toContain('fig.yaml');
  });

  it('must be named as a lowercase slug ending in .yaml', () => {
    expect(checkGuides({ 'Fig Tree.yml': MINIMAL }, ISSUES).errors.join()).toContain('Fig Tree.yml');
  });
});

describe('toxicity', () => {
  const toxicity = (people: string, pets = '{ status: none-found }') =>
    `${BARE}toxicity:\n  people: ${people}\n  pets: ${pets}\n`;

  it('is required: a guide without it fails the build', () => {
    const { errors, warnings } = check({ fig: BARE });
    expect(errors).toEqual(['fig.yaml: toxicity: missing']);
    expect(warnings).toEqual([]);
  });

  it('is reported with a note, or none-found', () => {
    const guide = toxicity(
      '{ status: reported, note: The sap irritates skin. }',
      '{ status: none-found, animals: [dogs, cats] }',
    );
    expect(check({ fig: guide })).toMatchObject({ errors: [], warnings: [] });
  });

  it.each([
    '{ status: non-toxic }',
    '{ status: reported }',
    '{ status: none-found, note: Safe to eat. }',
    '{ status: reported, note: The fruit is non-toxic. }',
    '{ status: reported, note: Not known to be poisonous. }',
  ])('rejects %s', (people) => {
    expect(errorsOf(toxicity(people))).toContain('fig.yaml: toxicity.people');
  });

  it('needs both people and pets', () => {
    expect(errorsOf(`${BARE}toxicity:\n  people: { status: none-found }\n`)).toContain('toxicity.pets');
  });
});

describe('feeding amounts', () => {
  const amount = `feedingPlan:
  vegetative: { emphasis: nitrogen, amount: { min: 1, max: 3, unit: oz } }
`;

  it('need a maximum rate', () => {
    expect(errorsOf(MINIMAL + amount)).toContain('maxRate');
  });

  it('are accepted within a maximum rate in the same unit', () => {
    expect(errorsOf(`${MINIMAL}${amount}maxRate: { amount: 3, unit: oz }\n`)).toBe('');
  });

  it('may not exceed the maximum rate', () => {
    expect(errorsOf(`${MINIMAL}${amount}maxRate: { amount: 2, unit: oz }\n`)).toContain('above maxRate');
  });

  it('are written in the unit of the maximum rate', () => {
    expect(errorsOf(`${MINIMAL}${amount}maxRate: { amount: 3, unit: cup }\n`)).toContain('unit of maxRate');
  });
});

describe('references', () => {
  const companion = (id: string) =>
    `companions:\n  - { guideId: ${id}, reason: Shade, evidence: folk }\n`;
  const tombstone = 'retired: { on: 2026-12-14, reason: Merged into fig }\n';

  it('must name a built-in guide that exists', () => {
    expect(errorsOf(MINIMAL + companion('comfrey'))).toContain('comfrey');
    expect(check({ fig: MINIMAL + companion('comfrey'), comfrey: MINIMAL }).errors).toEqual([]);
  });

  it('may not point at a retired guide', () => {
    const { errors } = check({ fig: MINIMAL + companion('old-fig'), 'old-fig': tombstone });
    expect(errors.join()).toContain('old-fig');
  });

  it('must name a known issue', () => {
    expect(errorsOf(`${MINIMAL}risks:\n  - { issueId: root-rot }\n`)).toBe('');
    expect(errorsOf(`${MINIMAL}risks:\n  - { issueId: gremlins }\n`)).toContain('gremlins');
  });
});

describe('a retired guide', () => {
  it('is bundled apart from the live ones', () => {
    const { errors, data } = check({
      fig: MINIMAL,
      'old-fig': 'retired: { on: 2026-12-14, reason: Merged, replacedBy: fig }\n',
    });
    expect(errors).toEqual([]);
    expect(data.guides.map((g) => g.id)).toEqual(['fig']);
    expect(data.retiredGuides).toMatchObject([{ id: 'old-fig', retired: { replacedBy: 'fig' } }]);
  });

  it('holds no content', () => {
    expect(errorsOf(`${MINIMAL}retired: { on: 2026-12-14, reason: Merged }\n`)).toContain('name');
  });
});

describe('a review stamp', () => {
  const stamped = MINIMAL.replace(
    'core: null',
    'core: { by: owner, on: 2026-12-14, revision: 1 }',
  );
  const sources = (second: string) =>
    stamped.replace('  - name: One', `  - { name: One, accessed: 2026-12-14 }\n  - ${second}`);

  it('needs two sources, each with an accessed date', () => {
    expect(errorsOf(sources('{ name: Two, accessed: 2026-12-14 }'))).toBe('');
    expect(errorsOf(sources('{ name: Two }'))).toContain('accessed');
    expect(errorsOf(stamped.replace('- name: One', '- { name: One, accessed: 2026-12-14 }'))).toContain(
      'two sources',
    );
  });

  it('cannot be for a later revision than the guide has', () => {
    const later = sources('{ name: Two, accessed: 2026-12-14 }').replace('revision: 1 }', 'revision: 2 }');
    expect(errorsOf(later)).toContain('reviews.core');
  });
});

describe('a fungus guide (issues #211, #212, #213)', () => {
  const MUSHROOM = MINIMAL.replace('layer: understory', 'layer: fungus').replace(
    'tasks:\n',
    `plantingWindows:
  - { zones: { min: 8a, max: 9b }, method: inoculate, substrate: logs, months: { from: 12, to: 2 } }
tasks:
`,
  );

  it('is a layer, started by inoculating a substrate', () => {
    expect(check({ fig: MUSHROOM }).errors).toEqual([]);
    expect(check({ fig: MUSHROOM }).data.guides[0]).toMatchObject({ layer: 'fungus', plantingWindows: [{ method: 'inoculate', substrate: 'logs' }] });
  });

  it('may take each of the four substrates', () => {
    for (const substrate of ['logs', 'straw', 'wood-chips', 'sawdust-blocks']) {
      expect(check({ fig: MUSHROOM.replace('substrate: logs', `substrate: ${substrate}`) }).errors).toEqual([]);
    }
    expect(errorsOf(MUSHROOM.replace('substrate: logs', 'substrate: moss'))).toContain('substrate');
  });

  it('needs an inoculate window with a substrate when the layer is fungus', () => {
    expect(errorsOf(MINIMAL.replace('layer: understory', 'layer: fungus'))).toContain('a fungus needs an inoculate planting window');
    expect(errorsOf(MUSHROOM.replace('method: inoculate, substrate: logs', 'method: division'))).toContain('a fungus needs an inoculate planting window');
  });

  it('an inoculate window needs its substrate, and only inoculate has one', () => {
    expect(errorsOf(MUSHROOM.replace(', substrate: logs', ''))).toContain('inoculate needs a substrate');
    expect(errorsOf(MINIMAL.replace('tasks:\n', 'plantingWindows:\n  - { zones: { min: 8a, max: 9b }, method: seed, substrate: logs, months: { from: 3, to: 5 } }\ntasks:\n'))).toContain('inoculate needs a substrate, and only inoculate has one');
  });

  it('only a fungus is inoculated', () => {
    expect(errorsOf(MUSHROOM.replace('layer: fungus', 'layer: shrub'))).toContain('only a fungus is inoculated');
  });

  it('may have one seasonal window or two, but not a list of one', () => {
    const task = (window: string) => MINIMAL.replace('water: { everyDays: 3 }', `water: { everyDays: 3 }\n  harvest: { everyDays: 7, window: ${window} }`);
    expect(check({ fig: task('{ from: 3, to: 5 }') }).errors).toEqual([]);
    expect(check({ fig: task('[{ from: 3, to: 5 }, { from: 10, to: 11 }]') }).errors).toEqual([]);
    expect(errorsOf(task('[{ from: 3, to: 5 }]'))).toContain('tasks.harvest.window');
    expect(errorsOf(task('[{ from: 3, to: 13 }, { from: 10, to: 11 }]'))).toContain('tasks.harvest.window');
  });
});
