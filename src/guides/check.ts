// The build-time checks on the built-in guides: each file against the schema, then the rules
// that span fields and files.
import { parse } from 'yaml';
import type { z } from 'zod';
import {
  builtInGuide,
  issueDictionary,
  tombstone,
  type BuiltInGuide,
  type GuideData,
} from './schema.ts';
import { REVIEW_SECTIONS } from './constants.ts';

const FILENAME = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.yaml$/;

/** The guide id a filename gives, or undefined if it is not a guide filename. */
export const guideId = (filename: string): string | undefined => FILENAME.exec(filename)?.[1];

function read<T>(file: string, text: string, pick: (raw: unknown) => z.ZodType<T>, errors: string[]) {
  let raw: unknown;
  try {
    raw = parse(text);
  } catch (error) {
    errors.push(`${file}: ${(error as Error).message}`);
    return undefined;
  }
  const result = pick(raw).safeParse(raw);
  if (result.success) return result.data;
  for (const issue of result.error.issues) {
    errors.push(`${file}: ${issue.path.join('.') || '(file)'}: ${issue.message}`);
  }
  return undefined;
}

const isTombstone = (raw: unknown) => typeof raw === 'object' && raw !== null && 'retired' in raw;

function checkFeeding(guide: BuiltInGuide): string[] {
  const { maxRate, feedingPlan = {} } = guide;
  return Object.entries(feedingPlan).flatMap(([stage, { amount }]) => {
    if (!amount) return [];
    const at = `feedingPlan.${stage}.amount`;
    if (!maxRate) return [`${at}: an amount needs maxRate`];
    if (amount.unit !== maxRate.unit) return [`${at}: not in the unit of maxRate`];
    return amount.max > maxRate.amount ? [`${at}: above maxRate`] : [];
  });
}

/**
 * A fungus is started by inoculating something, and nothing else is (issues #211, #212): the layer and the
 * method go together, so a mushroom cannot be filed as a ground cover with "division" again.
 */
function checkFungus({ layer, plantingWindows = [] }: BuiltInGuide): string[] {
  const inoculates = plantingWindows.some((w) => w.method === 'inoculate');
  if (layer === 'fungus' && !inoculates) return ['layer: a fungus needs an inoculate planting window with a substrate'];
  if (layer !== 'fungus' && inoculates) return ['plantingWindows: only a fungus is inoculated'];
  return [];
}

function checkStamps({ reviews, sources, revision }: BuiltInGuide): string[] {
  return REVIEW_SECTIONS.flatMap((section) => {
    const stamp = reviews[section];
    if (!stamp) return [];
    const at = `reviews.${section}`;
    const errors = [];
    if (sources.length < 2) errors.push(`${at}: a stamp needs at least two sources`);
    if (sources.some((s) => !s.accessed)) errors.push(`${at}: every source needs accessed`);
    if (stamp.revision > revision) errors.push(`${at}: stamped for a revision that does not exist`);
    return errors;
  });
}

/**
 * Checks the guide files (filename to text) and the issue dictionary. The data is complete only
 * when there are no errors. A warning does not fail the build.
 */
export function checkGuides(
  files: Record<string, string>,
  issuesText: string,
): { errors: string[]; warnings: string[]; data: GuideData } {
  const errors: string[] = [];
  const data: GuideData = {
    guides: [],
    retiredGuides: [],
    issues: read('issues.yaml', issuesText, () => issueDictionary, errors) ?? {},
  };

  for (const file of Object.keys(files).sort()) {
    const id = guideId(file);
    if (!id) {
      errors.push(`${file}: a guide file is named <lowercase-slug>.yaml`);
      continue;
    }
    const parsed = read<object>(
      file,
      files[file],
      (raw) => (isTombstone(raw) ? tombstone : builtInGuide),
      errors,
    );
    if (!parsed) continue;
    if ('retired' in parsed) data.retiredGuides.push({ id, ...(parsed as z.infer<typeof tombstone>) });
    else data.guides.push({ id, ...(parsed as z.infer<typeof builtInGuide>) });
  }

  const live = new Set(data.guides.map((g) => g.id));
  for (const guide of data.guides) {
    const found = [...checkFeeding(guide), ...checkStamps(guide), ...checkFungus(guide)];
    for (const list of ['companions', 'badNeighbours'] as const) {
      for (const { guideId: other } of guide[list] ?? []) {
        if (other === guide.id || !live.has(other)) {
          found.push(`${list}: no other built-in guide "${other}"`);
        }
      }
    }
    for (const { issueId } of guide.risks ?? []) {
      if (!Object.hasOwn(data.issues, issueId)) found.push(`risks: no issue "${issueId}"`);
    }
    errors.push(...found.map((message) => `${guide.id}.yaml: ${message}`));
  }
  for (const { id, retired } of data.retiredGuides) {
    if (retired.replacedBy && !live.has(retired.replacedBy)) {
      errors.push(`${id}.yaml: retired.replacedBy: no guide "${retired.replacedBy}"`);
    }
  }

  // Every built-in guide records toxicity for people and pets (issue #128): a warning while some had none,
  // an error now that all do.
  for (const guide of data.guides) {
    if (!guide.toxicity) errors.push(`${guide.id}.yaml: toxicity: missing`);
  }

  return { errors, warnings: [] as string[], data };
}
