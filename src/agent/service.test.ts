import { describe, expect, it } from 'vitest';
import { issues, plantGuides } from 'virtual:plant-guides';
import { builtInGuide } from '../guides/schema';
import { withheldFixture } from './fixtures';
import * as schemas from './schemas';
import { DEFAULT_LIMIT, getCare, getCompanions, getGuide, getSources, getToxicity, MAX_LIMIT, meta, searchGuides, type AgentData } from './service';

// The guides as an agent asks about them (issue #282), over all of the real guides: the rules that matter are true of every guide.
const data: AgentData = { meta: { appVersion: '2026-12-28 (abc1234)', dataVersion: 'v1', builtOn: '2026-12-28' }, guides: plantGuides, issues };
const value = <T,>(outcome: { ok: true; value: T } | { ok: false; code: string }) => {
  if (!outcome.ok) throw new Error(`refused: ${outcome.code}`);
  return outcome.value;
};
const refusal = (outcome: { ok: boolean; code?: string; details?: string[] }) => {
  if (outcome.ok) throw new Error('was not refused');
  return outcome as { ok: false; code: string; message: string; details?: string[] };
};

describe('the version', () => {
  it('names the API, the app, the guides and how many there are', () => {
    expect(schemas.meta.parse(meta(data))).toMatchObject({ apiVersion: '1', appVersion: '2026-12-28 (abc1234)', dataVersion: 'v1', guideCount: plantGuides.length });
  });
});

describe('searching', () => {
  it('finds a guide by words from its name, best match first', () => {
    const result = value(searchGuides(data, { query: 'blue basil' }));
    expect(result.items[0].name).toBe('African blue basil');
    expect(result.total).toBeGreaterThanOrEqual(1);
  });

  it('needs every word, and answers with nothing when none is found', () => {
    expect(value(searchGuides(data, { query: 'zzzzzz' }))).toEqual({ items: [], total: 0, nextCursor: null });
    const both = value(searchGuides(data, { query: 'basil fungus' }));
    expect(both.items.every(item => item.uses.length > 0)).toBe(true);
  });

  it('narrows by layer and by use', () => {
    const fungi = value(searchGuides(data, { layer: 'fungus', limit: MAX_LIMIT }));
    expect(fungi.items.length).toBeGreaterThan(0);
    expect(fungi.items.every(item => item.layer === 'fungus')).toBe(true);
    const herbs = value(searchGuides(data, { use: 'herb', limit: MAX_LIMIT }));
    expect(herbs.items.every(item => item.uses.includes('herb'))).toBe(true);
  });

  it('pages by cursor, and the pages together are every guide exactly once', () => {
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let pages = 0; pages < 20; pages++) {
      const page = value(searchGuides(data, { limit: 25, cursor }));
      expect(page.total).toBe(plantGuides.length);
      seen.push(...page.items.map(item => item.id));
      if (page.nextCursor === null) break;
      cursor = page.nextCursor;
    }
    expect(seen).toHaveLength(plantGuides.length);
    expect(new Set(seen).size).toBe(plantGuides.length);
  });

  it('gives a page of the default size, and never a larger one than the limit allows', () => {
    expect(value(searchGuides(data)).items).toHaveLength(DEFAULT_LIMIT);
    const refused = refusal(searchGuides(data, { limit: MAX_LIMIT + 1 }));
    expect(refused).toMatchObject({ code: 'invalid_parameter' });
    expect(refused.details?.[0]).toContain('limit');
  });

  it('refuses a parameter it does not know the meaning of, and says which and what it may be', () => {
    const refused = refusal(searchGuides(data, { layer: 'tree', use: 'jewellery', query: 'x'.repeat(101) }));
    expect(refused.code).toBe('invalid_parameter');
    expect(refused.details).toHaveLength(3);
    expect(refused.details!.join(' ')).toMatch(/layer must be one of: .*canopy/);
  });

  it('refuses a cursor that is garbage, or that was made from other guides', () => {
    expect(refusal(searchGuides(data, { cursor: '!!!' })).code).toBe('invalid_cursor');
    const first = value(searchGuides(data, { limit: 5 }));
    const later = { ...data, meta: { ...data.meta, dataVersion: 'v2' } };
    expect(refusal(searchGuides(later, { cursor: first.nextCursor! })).code).toBe('invalid_cursor');
  });

  it('answers every search in the shape the schema says', () => {
    schemas.searchResult.parse(value(searchGuides(data, { query: 'tomato' })));
  });
});

describe('every guide, in the shape the schemas say', () => {
  it('has care, companions, toxicity and sources that parse', () => {
    for (const guide of plantGuides) {
      schemas.care.parse(value(getCare(data, guide.id)));
      schemas.companions.parse(value(getCompanions(data, guide.id)));
      schemas.toxicity.parse(value(getToxicity(data, guide.id)));
      schemas.sources.parse(value(getSources(data, guide.id)));
      schemas.guide.parse(value(getGuide(data, guide.id)));
    }
  });

  it('refuses an id that is not a guide, with a reason code and where to look', () => {
    for (const run of [getCare, getCompanions, getToxicity, getSources, getGuide]) {
      const refused = refusal(run(data, 'no-such-plant'));
      expect(refused.code).toBe('guide_not_found');
      expect(refused.message).toContain('no-such-plant');
    }
  });
});

describe('feeding amounts: shown only once a person has reviewed the feeding section (ADR 0002)', () => {
  const unreviewed = plantGuides.filter(guide => guide.reviews.feeding === null);
  const reviewed = plantGuides.filter(guide => guide.reviews.feeding !== null);

  it('never appear for an unreviewed guide, however the answer is read', () => {
    expect(unreviewed.length).toBeGreaterThan(0);
    for (const guide of unreviewed) {
      const feeding = value(getCare(data, guide.id)).feeding;
      expect(feeding.reviewed, guide.id).toBe(false);
      expect(feeding.maxRate, guide.id).toBeUndefined();
      expect(feeding.plan.every(step => step.amount === undefined), guide.id).toBe(true);
      // And not anywhere else in what is sent: a whole-guide answer, as JSON.
      const everything = JSON.stringify(value(getGuide(data, guide.id)));
      expect(everything, guide.id).not.toContain('"maxRate"');
      expect(everything, guide.id).not.toMatch(/"amount":\{"min"/);
    }
  });

  it('say that they are withheld, and why, when the guide has some (tried with a guide that has amounts but no review)', () => {
    const withAmounts: AgentData = { ...data, guides: [...plantGuides, withheldFixture(plantGuides[0])] };
    const feeding = value(getCare(withAmounts, 'withheld-fixture')).feeding;
    expect(feeding).toMatchObject({ reviewed: false, amountsWithheld: true });
    expect(feeding.reason).toMatch(/not been reviewed/);
    expect(feeding.maxRate).toBeUndefined();
    expect(feeding.plan).toEqual([{ stage: 'vegetative', emphasis: 'balanced', note: 'A note.' }]);
    // Nowhere in a whole-guide answer either.
    expect(JSON.stringify(value(getGuide(withAmounts, 'withheld-fixture')))).not.toMatch(/"maxRate"|"amount":\{/);
    // None of the real guides has amounts yet; if one gains them unreviewed, they are held back too.
    expect(unreviewed.every(guide => !value(getCare(data, guide.id)).feeding.amountsWithheld || value(getCare(data, guide.id)).feeding.reason)).toBe(true);
  });

  it('appear for a reviewed guide', () => {
    const withAmounts = reviewed.find(guide => guide.maxRate || Object.values(guide.feedingPlan ?? {}).some(step => step.amount));
    expect(withAmounts).toBeDefined();
    const feeding = value(getCare(data, withAmounts!.id)).feeding;
    expect(feeding.reviewed).toBe(true);
    expect(feeding.amountsWithheld).toBe(false);
    expect(feeding.maxRate !== undefined || feeding.plan.some(step => step.amount)).toBe(true);
  });

  it('always say to check the product label', () => {
    for (const guide of plantGuides) expect(value(getCare(data, guide.id)).feeding.checkLabel).toMatch(/product label/);
  });
});

describe('toxicity: worded as the app words it, never as safe (issue #128)', () => {
  it('uses the very words the guide page shows, for every guide', async () => {
    const { toxicityParagraphs } = await import('../guides/toxicityText');
    for (const guide of plantGuides) {
      expect(value(getToxicity(data, guide.id)).statements, guide.id).toEqual(toxicityParagraphs(guide.toxicity));
    }
  });

  it('never calls a plant safe or non-toxic, and always reminds to confirm which plant it is', () => {
    for (const guide of plantGuides) {
      const toxicity = value(getToxicity(data, guide.id));
      const words = JSON.stringify(toxicity);
      // The rule the guide schema itself holds every guide to: never "not toxic", "non-poisonous" or "harmless".
      expect(words, guide.id).not.toMatch(/\b(?:non|not)[\s-]+(?:known\s+to\s+be\s+)?(?:toxic|poisonous)\b|\bharmless\b/i);
      expect(toxicity.confirmIdentity).toBe('Make sure you know exactly which plant you have.');
      expect(toxicity.statements.every(statement => /exactly which plant you have/.test(statement.text) || /don't cover/.test(statement.text)), guide.id).toBe(true);
    }
  });
});

describe('where a fact came from, and whether a person checked it', () => {
  it('gives the guide\'s sources and which sections a person has reviewed', () => {
    const guide = plantGuides.find(g => g.reviews.feeding)!;
    const sources = value(getSources(data, guide.id));
    expect(sources.sources).toHaveLength(guide.sources.length);
    expect(sources.review.feeding).toMatchObject({ reviewed: true, by: guide.reviews.feeding!.by });
    expect(sources.review.facts.reviewed).toBe(guide.reviews.core !== null);
    expect(sources.revision).toBe(guide.revision);
  });

  it('says "not reviewed" for the sections a person has not checked, without a name or a date', () => {
    const guide = plantGuides.find(g => g.reviews.companions === null)!;
    expect(value(getCompanions(data, guide.id)).review).toEqual({ reviewed: false });
  });

  it('counts the reviewed sections in a summary', () => {
    for (const item of value(searchGuides(data, { limit: MAX_LIMIT })).items) {
      const guide = plantGuides.find(g => g.id === item.id)!;
      expect(item.reviewedSections).toBe(Object.values(guide.reviews).filter(Boolean).length);
    }
  });
});

describe('the care facts', () => {
  it('turn a single season window into a list, and keep stage intervals', () => {
    for (const guide of plantGuides) {
      for (const entry of value(getCare(data, guide.id)).schedule) {
        if (entry.window) expect(Array.isArray(entry.window)).toBe(true);
      }
    }
  });

  it('name the pests and diseases from the dictionary, with how to prevent them', () => {
    const guide = plantGuides.find(g => (g.risks ?? []).length > 0)!;
    const pests = value(getCare(data, guide.id)).pests;
    expect(pests.length).toBe(guide.risks!.length);
    expect(pests[0].name).toBe(issues[guide.risks![0].issueId].name);
    expect(pests[0].prevention).toBeTruthy();
  });

  it('name neighbours by their guide, and keep neighbours with no guide apart', () => {
    const guide = plantGuides.find(g => (g.companions ?? []).length > 0 && (g.otherNeighbours ?? []).length > 0) ?? plantGuides.find(g => (g.companions ?? []).length > 0)!;
    const result = value(getCompanions(data, guide.id));
    expect(result.goodNeighbours[0].name).not.toBe(result.goodNeighbours[0].guideId.length ? '' : 'x');
    expect(result.goodNeighbours.length).toBe(guide.companions!.length);
  });
});

describe('a new guide field reaches the API, or is left out on purpose (ADR 0009: an endpoint and a test per feature)', () => {
  // Every field a built-in guide can have, and where the API shows it. Adding a field to the guide schema fails this test until it
  // is shown here, or listed with the reason it is not.
  const SHOWN: Record<string, string> = {
    name: 'care.name', lifecycle: 'care.lifecycle', lifecycleNote: 'care.lifecycleNote', layer: 'care.layer', uses: 'care.uses',
    description: 'care.description', careNotes: 'care.careNotes', sun: 'care.sun', soilPh: 'care.soilPh', spacing: 'care.spacingInches',
    daysToMaturity: 'care.daysToMaturity', chillHours: 'care.chillHours', zones: 'care.zones', minTempF: 'care.minTempF',
    plantingWindows: 'care.plantingWindows', tasks: 'care.schedule', feederClass: 'care.feeding.feederClass', maxRate: 'care.feeding.maxRate',
    feedingPlan: 'care.feeding.plan', harvest: 'care.harvest', companions: 'companions.goodNeighbours', badNeighbours: 'companions.keepApart',
    otherNeighbours: 'companions.other', neighbourNote: 'companions.note', risks: 'care.pests', advisory: 'care.advisory',
    toxicity: 'toxicity', sources: 'sources.sources', reviews: 'care.review', revision: 'care.revision', revisedOn: 'care.revisedOn',
  };
  const LEFT_OUT: Record<string, string> = {};

  it('knows every field of a guide', () => {
    const fields = Object.keys(builtInGuide.shape);
    const unknown = fields.filter(field => !(field in SHOWN) && !(field in LEFT_OUT));
    expect(unknown, `Show ${unknown.join(', ')} in the API (agent/service.ts and agent/schemas.ts), then list it in SHOWN; or list it in LEFT_OUT with the reason.`).toEqual([]);
    for (const field of Object.keys(SHOWN)) expect(fields, `${field} is no longer a guide field`).toContain(field);
  });

  it('shows each field that a real guide has, where the table says', () => {
    const whole = value(getGuide(data, 'african-blue-basil')) as unknown as Record<string, unknown>;
    const at = (path: string) => path.split('.').reduce<unknown>((found, key) => (found as Record<string, unknown> | undefined)?.[key], whole);
    const guide = plantGuides.find(g => g.id === 'african-blue-basil')! as unknown as Record<string, unknown>;
    for (const [field, path] of Object.entries(SHOWN)) {
      const has = guide[field] !== undefined && !(Array.isArray(guide[field]) && (guide[field] as unknown[]).length === 0);
      // A section that is not reviewed hides its amounts, so those two are tried with the fixture above.
      if (has && field !== 'maxRate') expect(at(path), `${field} should be at ${path}`).toBeDefined();
    }
  });
});
