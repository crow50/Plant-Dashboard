import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { SCHEMAS } from './schemas';

const stamp = { id: 't1', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const ok = (record: unknown) => v.safeParse(SCHEMAS.soilTest, record).success;
const base = { ...stamp, areaId: 'a1', date: '2026-03-01', method: 'kit' };

describe('the backup schema for a Soil Test', () => {
  it('accepts readings, and keeps a field it does not know', () => {
    const parsed = v.safeParse(SCHEMAS.soilTest, { ...base, ph: 6.1, nitrogenPpm: 12, texture: 'loam', future: 1 });
    expect(parsed.success).toBe(true);
    expect((parsed.output as unknown as { future: number }).future).toBe(1);
  });
  it('refuses a bad pH, date, method or negative level', () => {
    expect(ok({ ...base, ph: 15 })).toBe(false);
    expect(ok({ ...base, date: 'March' })).toBe(false);
    expect(ok({ ...base, method: 'guess' })).toBe(false);
    expect(ok({ ...base, potassiumPpm: -3 })).toBe(false);
    expect(ok({ ...base, areaId: undefined })).toBe(false);
  });
});
