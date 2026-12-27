import { describe, expect, it } from 'vitest';
import { checkGuideContent, planArchiveCustomGuide, planCreateCustomGuide, planDeleteCustomGuide, planUpdateCustomGuide } from './guidePlanners';
import type { Change, CustomPlantGuide, Plant } from './records';
import type { GuideContent } from '../guides/schema';

const ctx = { now: '2026-03-10T09:00:00.000Z', newId: () => 'g1' };
const stamp = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const content: GuideContent = { name: ' Gooseberry ', lifecycle: 'perennial', tasks: { water: { everyDays: 4 } } };
const guide = (over: Partial<CustomPlantGuide> = {}): CustomPlantGuide => ({ id: 'g1', ...stamp, content: { ...content, name: 'Gooseberry' }, ...over });
const plant = (over: Partial<Plant> = {}): Plant => ({ id: 'p1', ...stamp, guideId: 'g1', areaId: 'a', name: 'Goosey', stage: 'vegetative', addedOn: '2026-03-01', ...over });
const put = (changes: Change[]) => (changes[0] as { put: CustomPlantGuide }).put;

describe('creating', () => {
  it('trims the name and records what a copy came from', () => {
    const made = put(planCreateCustomGuide(content, { guideId: 'blueberry', revision: 2 }, ctx));
    expect(made).toMatchObject({ id: 'g1', content: { name: 'Gooseberry' }, copiedFrom: { guideId: 'blueberry', revision: 2 } });
    expect(put(planCreateCustomGuide(content, undefined, ctx))).not.toHaveProperty('copiedFrom');
  });
  it('is refused without a name or lifecycle, and with a bad interval', () => {
    expect(() => checkGuideContent({ ...content, name: '  ' })).toThrow('name');
    expect(() => checkGuideContent({ ...content, lifecycle: 'x' as never })).toThrow('annual');
    expect(() => checkGuideContent({ ...content, tasks: { water: { everyDays: 0 } } })).toThrow('whole number');
    expect(() => checkGuideContent({ ...content, tasks: { water: { everyDays: 1.5 } } })).toThrow('whole number');
    expect(() => checkGuideContent({ ...content, spacing: -1 })).toThrow('Spacing');
    expect(() => checkGuideContent({ ...content, minTempF: NaN })).toThrow('lowest');
  });
});

describe('limits that suit a garden', () => {
  it('refuses a temperature, an interval or a spacing no garden has', () => {
    for (const minTempF of [-500, -61, 131, 500]) expect(() => checkGuideContent({ ...content, minTempF })).toThrow('lowest temperature');
    for (const minTempF of [-60, 28, 130]) expect(() => checkGuideContent({ ...content, minTempF })).not.toThrow();
    expect(() => checkGuideContent({ ...content, tasks: { water: { everyDays: 99999 } } })).toThrow('1 to 3650');
    expect(() => checkGuideContent({ ...content, tasks: { water: { everyDays: 3650 } } })).not.toThrow();
    expect(() => checkGuideContent({ ...content, spacing: 100000 })).toThrow('up to 1200 inches');
    expect(() => checkGuideContent({ ...content, spacing: 1200 })).not.toThrow();
  });
});

describe('a guide of your own can be a fungus (issue #211)', () => {
  it('takes the fungus layer, and no other that is not on the list', () => {
    expect(() => checkGuideContent({ ...content, layer: 'fungus' })).not.toThrow();
    expect(() => checkGuideContent({ ...content, layer: 'mushroom' as never })).toThrow('Layer');
  });
});

describe('editing and archiving', () => {
  it('updates the content and keeps what the guide was copied from', () => {
    const next = put(planUpdateCustomGuide([guide({ copiedFrom: { guideId: 'b', revision: 1 } })], 'g1', { ...content, name: 'Red gooseberry' }, ctx));
    expect(next).toMatchObject({ content: { name: 'Red gooseberry' }, copiedFrom: { guideId: 'b' }, updatedAt: ctx.now });
    expect(() => planUpdateCustomGuide([], 'g1', content, ctx)).toThrow('does not exist');
    expect(() => planUpdateCustomGuide([guide({ deletedAt: 'x' })], 'g1', content, ctx)).toThrow('does not exist');
  });
  it('archives and unarchives', () => {
    const archived = put(planArchiveCustomGuide([guide()], 'g1', true, ctx));
    expect(archived.archived).toBe(true);
    expect(put(planArchiveCustomGuide([archived], 'g1', false, ctx))).not.toHaveProperty('archived');
  });
});

describe('deleting', () => {
  it('tombstones a guide no Plant uses', () => {
    expect(put(planDeleteCustomGuide([guide()], [plant({ guideId: 'other' })], 'g1', ctx))).toMatchObject({ deletedAt: ctx.now });
  });
  it('is refused while any Plant uses it, a removed one included', () => {
    expect(() => planDeleteCustomGuide([guide()], [plant()], 'g1', ctx)).toThrow('archived');
    expect(() => planDeleteCustomGuide([guide()], [plant({ removedOn: '2026-03-02' })], 'g1', ctx)).toThrow('archived');
  });
  it('a deleted Plant does not hold it', () => {
    expect(planDeleteCustomGuide([guide()], [plant({ deletedAt: '2026-03-02T00:00:00.000Z' })], 'g1', ctx)).toHaveLength(1);
  });
});
