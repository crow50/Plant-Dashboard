import type { BuiltInGuide } from '../guides/schema';

/** A guide with feeding amounts that no person has reviewed: today's real drafts leave amounts out, so the rule needs this to be tried. */
export const withheldFixture = (guide: BuiltInGuide): BuiltInGuide => ({
  ...guide,
  id: 'withheld-fixture',
  name: 'Withheld fixture',
  reviews: { ...guide.reviews, feeding: null },
  maxRate: { amount: 2, unit: 'oz' },
  feedingPlan: { vegetative: { emphasis: 'balanced', note: 'A note.', amount: { min: 1, max: 2, unit: 'oz' } } },
});
