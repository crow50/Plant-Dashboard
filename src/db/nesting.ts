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
