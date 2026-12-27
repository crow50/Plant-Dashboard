import { describe, expect, it } from 'vitest';
import type { Recurrence } from '../db/records';
import { nextDueDate } from './due';

describe('the next due date', () => {
  it('is one interval after the date care happened', () => {
    expect(nextDueDate('feed', { everyDays: 7 }, 'vegetative', '2026-03-01', '2026-03-02')).toBe('2026-03-08');
  });

  it('wraps the month and the year', () => {
    expect(nextDueDate('feed', { everyDays: 10 }, 'vegetative', '2026-12-28', '2026-12-28')).toBe('2027-01-07');
  });

  it('is today when the interval has already run out', () => {
    expect(nextDueDate('feed', { everyDays: 3 }, 'vegetative', '2026-03-01', '2026-03-20')).toBe('2026-03-20');
  });

  it('is due today when the interval ends today', () => {
    expect(nextDueDate('feed', { everyDays: 3 }, 'vegetative', '2026-03-01', '2026-03-04')).toBe('2026-03-04');
  });
});

describe('a seasonal window', () => {
  const growing: Recurrence = { everyDays: 14, window: { from: 4, to: 9 } };

  it('leaves a date inside the window alone, on both edges', () => {
    expect(nextDueDate('feed', growing, 'vegetative', '2026-04-01', '2026-04-01')).toBe('2026-04-15');
    expect(nextDueDate('feed', growing, 'vegetative', '2026-09-16', '2026-09-16')).toBe('2026-09-30');
  });

  it('moves a date after the window to the start of the next one', () => {
    expect(nextDueDate('feed', growing, 'vegetative', '2026-09-20', '2026-09-20')).toBe('2027-04-01');
  });

  it('moves a date before the window to its start this year', () => {
    expect(nextDueDate('feed', growing, 'vegetative', '2026-01-10', '2026-01-10')).toBe('2026-04-01');
  });

  it('can wrap the new year', () => {
    const winter: Recurrence = { everyDays: 30, window: { from: 11, to: 2 } };
    // Inside, in December and in January.
    expect(nextDueDate('feed', winter, 'dormant', '2026-11-05', '2026-11-05')).toBe('2026-12-05');
    expect(nextDueDate('feed', winter, 'dormant', '2026-12-20', '2026-12-20')).toBe('2027-01-19');
    // Past the end in March: wait for next November.
    expect(nextDueDate('feed', winter, 'dormant', '2027-02-20', '2027-02-20')).toBe('2027-11-01');
    // Before the start in June: November of this year.
    expect(nextDueDate('feed', winter, 'dormant', '2026-05-20', '2026-05-20')).toBe('2026-11-01');
  });

  it('is still inside the window after being floored at today', () => {
    // Overdue in a closed season: the next due date cannot be today, it waits for the window.
    expect(nextDueDate('feed', growing, 'vegetative', '2026-01-01', '2026-11-15')).toBe('2027-04-01');
  });
});

describe('Stage-conditioned intervals', () => {
  const byStage: Recurrence = { everyDays: 7, byStage: { vegetative: 3, dormant: 30 } };

  it("uses the interval of the Plant's Stage", () => {
    expect(nextDueDate('feed', byStage, 'vegetative', '2026-03-01', '2026-03-01')).toBe('2026-03-04');
    expect(nextDueDate('feed', byStage, 'dormant', '2026-03-01', '2026-03-01')).toBe('2026-03-31');
  });

  it('falls back to the base interval for a Stage with no entry, so omitting one never drops the Task', () => {
    expect(nextDueDate('amend', byStage, 'fruiting', '2026-03-01', '2026-03-01')).toBe('2026-03-08');
  });
});

describe('pausing a kind in a Stage', () => {
  const feed: Recurrence = { everyDays: 30, pausedStages: ['dormant'], byStage: { flowering: 14 } };

  it('is no Task at all in a paused Stage', () => {
    expect(nextDueDate('feed', feed, 'dormant', '2026-03-01', '2026-03-01')).toBeNull();
  });

  it('leaves the other Stages on their own interval', () => {
    expect(nextDueDate('feed', feed, 'flowering', '2026-03-01', '2026-03-01')).toBe('2026-03-15');
    expect(nextDueDate('feed', feed, 'vegetative', '2026-03-01', '2026-03-01')).toBe('2026-03-31');
  });

  it('never pauses water', () => {
    const water: Recurrence = { everyDays: 3, pausedStages: ['dormant'] };

    expect(nextDueDate('water', water, 'dormant', '2026-03-01', '2026-03-01')).toBe('2026-03-04');
  });
});

describe('water is never paused or held to a season', () => {
  it('falls back to the base interval for a Stage with no entry', () => {
    const byStage: Recurrence = { everyDays: 7, byStage: { vegetative: 3 } };

    expect(nextDueDate('water', byStage, 'dormant', '2026-03-01', '2026-03-01')).toBe('2026-03-08');
    expect(nextDueDate('water', byStage, 'vegetative', '2026-03-01', '2026-03-01')).toBe('2026-03-04');
  });

  it('ignores a seasonal window', () => {
    const windowed: Recurrence = { everyDays: 14, window: { from: 4, to: 9 } };

    expect(nextDueDate('water', windowed, 'dormant', '2026-11-01', '2026-11-01')).toBe('2026-11-15');
    expect(nextDueDate('feed', windowed, 'dormant', '2026-11-01', '2026-11-01')).toBe('2027-04-01');
  });
});

describe('more than one seasonal window (issue #213)', () => {
  // Lion's mane: spring and fall.
  const twice: Recurrence = { everyDays: 7, window: [{ from: 3, to: 5 }, { from: 10, to: 11 }] };
  const due = (from: string, today = from) => nextDueDate('harvest', twice, 'vegetative', from, today);

  it('leaves a date inside either window alone', () => {
    expect(due('2026-04-01')).toBe('2026-04-08');
    expect(due('2026-10-10')).toBe('2026-10-17');
  });

  it('moves a date between the windows to the start of the next one', () => {
    expect(due('2026-06-01')).toBe('2026-10-01');
    expect(due('2026-08-20')).toBe('2026-10-01');
  });

  it('moves a date after the last window to the start of next spring', () => {
    expect(due('2026-11-28')).toBe('2027-03-01');
    expect(due('2026-12-26')).toBe('2027-03-01');
  });

  it('moves a date before the first window to its start, not the fall one', () => {
    expect(due('2026-01-10')).toBe('2026-03-01');
  });

  it('treats an old single window exactly as before', () => {
    const one: Recurrence = { everyDays: 7, window: { from: 3, to: 5 } };
    expect(nextDueDate('harvest', one, 'vegetative', '2026-06-01', '2026-06-01')).toBe('2027-03-01');
  });

  it('handles a window that wraps the new year next to another', () => {
    const wrapping: Recurrence = { everyDays: 7, window: [{ from: 11, to: 2 }, { from: 6, to: 7 }] };
    expect(nextDueDate('harvest', wrapping, 'vegetative', '2026-03-05', '2026-03-05')).toBe('2026-06-01');
    expect(nextDueDate('harvest', wrapping, 'vegetative', '2026-12-01', '2026-12-01')).toBe('2026-12-08');
  });
});
