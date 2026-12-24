import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { SCHEMAS } from './schemas';

const stamp = { id: 'g1', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const ok = (record: unknown) => v.safeParse(SCHEMAS.customPlantGuide, record).success;

describe('the backup schema for a Custom Plant Guide', () => {
  it('accepts a guide with what it needs, and keeps fields it does not know', () => {
    const record = { ...stamp, content: { name: 'Gooseberry', lifecycle: 'perennial', tasks: { water: { everyDays: 4 } }, feedingPlan: { seedling: { emphasis: 'balanced' } } } };
    const parsed = v.safeParse(SCHEMAS.customPlantGuide, record);
    expect(parsed.success).toBe(true);
    expect((parsed.output as { content: { feedingPlan: unknown } }).content.feedingPlan).toEqual({ seedling: { emphasis: 'balanced' } });
  });
  it('accepts archived and copiedFrom', () => {
    expect(ok({ ...stamp, content: { name: 'x', lifecycle: 'annual' }, archived: true, copiedFrom: { guideId: 'blueberry', revision: 2 } })).toBe(true);
  });
  it('refuses a guide with no name, a bad lifecycle, or a task with no whole interval', () => {
    expect(ok({ ...stamp, content: { lifecycle: 'annual' } })).toBe(false);
    expect(ok({ ...stamp, content: { name: 'x', lifecycle: 'sometimes' } })).toBe(false);
    expect(ok({ ...stamp, content: { name: 'x', lifecycle: 'annual', tasks: { water: { everyDays: 0 } } } })).toBe(false);
    expect(ok({ ...stamp, content: 'nope' })).toBe(false);
  });
});
