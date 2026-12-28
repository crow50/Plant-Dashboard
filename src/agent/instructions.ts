// What an agent is told, and what the "For agents" page says: one list, so they cannot differ (issue #282).
export const INSTRUCTIONS = [
  'These are the Plant Guides built into Plant Dashboard: public reference data about garden plants, grown in a food forest in Florida (zone 9b) first. Everything here is read-only.',
  'Start with search_guides to find a guide id. Then use get_guide_care, get_guide_companions, get_guide_toxicity or get_guide_sources.',
  'Say where a fact comes from, and whether a person has reviewed its section: every answer has a "review" with reviewed true or false. A section that is not reviewed was drafted from the sources and not yet checked.',
  'Feeding amounts are withheld until the feeding section is reviewed, and the answer says so. Do not make one up. Tell the person to check their product label.',
  'Toxicity: repeat the "statements" as they are. "none-found" means the sources report nothing, which is not a guarantee. Never tell anyone a plant is safe or non-toxic, and tell them to be sure which plant they have.',
].join('\n');

/** The same, one rule to a line. */
export const RULES = INSTRUCTIONS.split('\n');
