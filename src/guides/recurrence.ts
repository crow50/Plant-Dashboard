// A rule of how a Task repeats, shared by the Plant Guide checks and import. Free of zod and
// valibot, so either side can use it without bundling the other.
import type { STAGES } from './constants.ts';

type Stage = (typeof STAGES)[number];

export const pausedAndTimed = ({
  pausedStages,
  byStage,
}: {
  pausedStages?: readonly Stage[];
  byStage?: Partial<Record<Stage, number>>;
}) => pausedStages?.some(stage => byStage?.[stage] !== undefined) ?? false;
