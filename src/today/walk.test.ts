import { describe, expect, it } from 'vitest';
import type { Area, Plant, Task } from '../db/records';
import { dueByArea } from './walk';

const stamp = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' };
const area = (id: string, name: string, permacultureZone?: number): Area => ({
  id, ...stamp, name, kind: 'bed', sheltered: false, heated: false, dismissedPairs: [], ...(permacultureZone !== undefined && { permacultureZone }),
});
const plant = (id: string, areaId: string, over: Partial<Plant> = {}): Plant => ({
  id, ...stamp, guideId: 'g', areaId, name: id, stage: 'vegetative', addedOn: '2026-03-01', ...over,
});
const task = (id: string, plantId: string, kind: Task['kind'], dueDate: string, over: Partial<Task> = {}): Task => ({
  id, ...stamp, plantId, kind, dueDate, status: 'open', recurrence: { everyDays: 3 }, ...over,
});
const today = '2026-03-10';

describe('dueByArea', () => {
  const areas = [area('far', 'Orchard', 4), area('none', 'Shelf'), area('near', 'Herb bed', 1)];
  const plants = [plant('b', 'near'), plant('a', 'near'), plant('c', 'far'), plant('d', 'none'), plant('gone', 'near', { removedOn: '2026-03-01' })];

  it('orders Areas by Permaculture Zone with no Zone last, and Plants by name inside a group', () => {
    const tasks = [
      task('1', 'b', 'water', today), task('2', 'a', 'water', '2026-03-08'), task('3', 'c', 'water', today), task('4', 'd', 'water', today),
    ];
    const due = dueByArea(areas, plants, tasks, today);
    expect(due.map(d => d.area.id)).toEqual(['near', 'far', 'none']);
    expect(due[0].groups[0].rows.map(r => r.plant.id)).toEqual(['a', 'b']);
    expect(due[0].groups[0].rows[0].overdue).toBe(2);
  });

  it('groups by kind in the usual order and counts the Area', () => {
    const tasks = [task('1', 'a', 'inspect', today), task('2', 'a', 'feed', today), task('3', 'a', 'water', today)];
    const [near] = dueByArea(areas, plants, tasks, today);
    expect(near.groups.map(g => g.kind)).toEqual(['water', 'feed', 'inspect']);
    expect(near.count).toBe(3);
  });

  it('leaves out future, snoozed, closed and removed-Plant Tasks, and Areas with nothing due', () => {
    const tasks = [
      task('1', 'a', 'water', '2026-03-11'),
      task('2', 'b', 'water', today, { snoozedUntil: '2026-03-12' }),
      task('3', 'c', 'water', today, { status: 'done' }),
      task('4', 'gone', 'water', today),
      task('5', 'd', 'water', today, { deletedAt: '2026-03-02T00:00:00.000Z' }),
    ];
    expect(dueByArea(areas, plants, tasks, today)).toEqual([]);
  });
});
