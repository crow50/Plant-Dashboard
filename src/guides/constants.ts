// The fixed lists a Plant Guide and a stored record both use. Kept apart from the zod schema so
// the app can import the values without bundling zod.

export const LIFECYCLES = ['annual', 'biennial', 'perennial'] as const;
export const LAYERS = [
  'canopy',
  'understory',
  'shrub',
  'herbaceous',
  'ground-cover',
  'root',
  'vine',
  // Mushrooms are not plants but are grown as Plants here (issue #211).
  'fungus',
] as const;
/** How a plant is started (issue #212). Inoculate is for fungi: spawn goes into a substrate. */
export const PLANTING_METHODS = ['seed', 'transplant', 'cutting', 'division', 'offset', 'inoculate'] as const;
/** What a fungus is inoculated into (issue #212). */
export const SUBSTRATES = ['logs', 'straw', 'wood-chips', 'sawdust-blocks'] as const;
export const USES = [
  'fruit',
  'vegetable',
  'nut',
  'herb',
  'tea',
  'medicinal',
  'spice',
  'nitrogen-fixer',
  'pollinator',
  'biomass',
  'ornamental',
  'fibre',
] as const;
export const STAGES = ['seedling', 'vegetative', 'flowering', 'fruiting', 'dormant'] as const;
export const TASK_KINDS = ['water', 'feed', 'amend', 'harvest', 'inspect'] as const;
export const FEEDER_CLASSES = ['light', 'moderate', 'heavy'] as const;
export const EMPHASES = ['balanced', 'nitrogen', 'phosphorus', 'potassium', 'low-nitrogen'] as const;
/** Mass, volume and count units (issue #45). */
export const UNITS = [
  'g',
  'kg',
  'oz',
  'lb',
  'mL',
  'L',
  'tsp',
  'tbsp',
  'fl oz',
  'cup',
  'qt',
  'gal',
  'each',
] as const;
export const REVIEW_SECTIONS = ['core', 'feeding', 'companions'] as const;

/** The pets a toxicity note can cover (issue #128). */
export const ANIMALS = ['dogs', 'cats', 'horses'] as const;
