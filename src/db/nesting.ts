// The one-level nesting rule for Areas, shared by the planners and the screens.
import type { Area } from './records';

/** An Area with no parent, or whose parent is gone. */
export const isTopLevel = (area: Area, areas: readonly Area[]) =>
  !areas.some(other => other.id === area.parentAreaId);

/**
 * The Areas that may hold this one, or a new one when `selfId` is left out: top level, not itself,
 * and none at all for an Area that already holds others.
 */
export function parentChoices(areas: readonly Area[], selfId?: string) {
  if (selfId && areas.some(area => area.parentAreaId === selfId)) return [];
  return areas.filter(area => area.id !== selfId && isTopLevel(area, areas));
}

/**
 * The Areas whose link to a parent breaks the one-level rule: themselves as parent, a loop, or a
 * second level. Links are accepted newest first, so it is the older one that gives way. A parent
 * that is gone is no link at all.
 */
export function brokenLinks(areas: readonly Area[]) {
  const live = new Map(areas.filter(area => !area.deletedAt).map(area => [area.id, area]));
  const newestFirst = [...live.values()]
    .filter(area => area.parentAreaId && live.has(area.parentAreaId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
  const children = new Set<string>();
  const parents = new Set<string>();
  return newestFirst.filter(area => {
    const parent = area.parentAreaId!;
    if (parent === area.id || children.has(parent) || parents.has(area.id)) return true;
    children.add(area.id);
    parents.add(parent);
    return false;
  });
}
