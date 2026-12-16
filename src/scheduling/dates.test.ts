import { afterAll, describe, expect, it } from 'vitest';
import { addDays, daysBetween, toLocalDate } from './dates';

// A zone with DST, so a day that is 23 or 25 hours long cannot hide behind a UTC machine.
const zone = process.env.TZ;
process.env.TZ = 'America/New_York';
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

it('runs in a zone with DST, so the cases below mean something', () => {
  // New York in July is UTC-4, and in January UTC-5.
  expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(240);
  expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(300);
});

describe('addDays', () => {
  it('wraps the month', () => {
    expect(addDays('2026-01-30', 3)).toBe('2026-02-02');
  });

  it('wraps the year', () => {
    expect(addDays('2026-12-30', 5)).toBe('2027-01-04');
  });

  it('knows leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('counts whole calendar days across both DST changes', () => {
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
  });

  it('goes backwards', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('daysBetween', () => {
  it('is the signed number of calendar days from the first date to the second', () => {
    expect(daysBetween('2026-01-01', '2026-01-11')).toBe(10);
    expect(daysBetween('2026-01-11', '2026-01-01')).toBe(-10);
    expect(daysBetween('2026-05-05', '2026-05-05')).toBe(0);
  });

  it('is exact across a year end and both DST changes', () => {
    expect(daysBetween('2026-12-25', '2027-01-05')).toBe(11);
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
  });
});

describe('toLocalDate', () => {
  it("is the device's calendar date, not the UTC one", () => {
    // 11:30pm on the evening the clocks go forward; UTC is already the next day.
    expect(toLocalDate(new Date(2026, 2, 8, 23, 30))).toBe('2026-03-08');
    expect(toLocalDate(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });
});

describe('a date that is not a date', () => {
  it('is refused', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow('Not a calendar date');
    expect(() => daysBetween('soon', '2026-01-01')).toThrow('Not a calendar date');
  });
});
