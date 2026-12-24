// What Today shows (issue #75): the Tasks due or overdue, by Area and then by kind. Pure.
import { byZoneThenName } from '../areas/areas';
import { TASK_KINDS } from '../guides/constants';
import { isOnToday, overdueDays } from '../scheduling/plan';
import type { Area, Plant, Task, TaskKind } from '../db/records';

export interface DueRow {
  task: Task;
  plant: Plant;
  /** Days past the original due date. */
  overdue: number;
}

export interface AreaDue {
  area: Area;
  groups: { kind: TaskKind; rows: DueRow[] }[];
  count: number;
}

/** Areas with something due, nearest the house first (no Zone last). Removed Plants and deleted records are left out. */
export function dueByArea(areas: readonly Area[], plants: readonly Plant[], tasks: readonly Task[], today: string): AreaDue[] {
  const result: AreaDue[] = [];
  for (const area of [...areas].sort(byZoneThenName(areas))) {
    const rows: DueRow[] = [];
    for (const plant of plants) {
      if (plant.areaId !== area.id || plant.removedOn || plant.deletedAt) continue;
      for (const task of tasks) {
        if (task.plantId === plant.id && isOnToday(task, today)) {
          rows.push({ task, plant, overdue: overdueDays(task, today) });
        }
      }
    }
    if (rows.length === 0) continue;
    const groups = TASK_KINDS.flatMap(kind => {
      const inKind = rows.filter(r => r.task.kind === kind).sort((a, b) => a.plant.name.localeCompare(b.plant.name));
      return inKind.length ? [{ kind, rows: inKind }] : [];
    });
    result.push({ area, groups, count: rows.length });
  }
  return result;
}
