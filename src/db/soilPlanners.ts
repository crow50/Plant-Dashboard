// Soil Test commands as pure planners (issue #81).
import type { PlanContext } from './planners';
import { SOIL_METHODS, type Area, type Change, type SoilMethod, type SoilTest } from './records';

export interface NewSoilTest {
  areaId: string;
  date: string;
  ph?: number;
  nitrogenPpm?: number;
  phosphorusPpm?: number;
  potassiumPpm?: number;
  organicMatter?: number;
  texture?: string;
  method: SoilMethod;
  lab?: string;
  note?: string;
}

const READINGS = ['ph', 'nitrogenPpm', 'phosphorusPpm', 'potassiumPpm', 'organicMatter', 'texture'] as const;

/** The fields of a test the owner set, checked and cleaned. */
function fields(areas: Area[], input: NewSoilTest, today: string) {
  if (!areas.some(a => a.id === input.areaId && !a.deletedAt)) throw new Error('That Area does not exist');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error('A test needs a date');
  if (input.date > today) throw new Error('A soil test cannot be dated in the future');
  if (!SOIL_METHODS.includes(input.method)) throw new Error('Choose home kit or lab');
  const texture = input.texture?.trim();
  if (input.ph === undefined && input.nitrogenPpm === undefined && input.phosphorusPpm === undefined &&
      input.potassiumPpm === undefined && input.organicMatter === undefined && !texture) {
    throw new Error('Enter at least one reading');
  }
  const inRange = (value: number | undefined, low: number, high: number, what: string) => {
    if (value !== undefined && !(Number.isFinite(value) && value >= low && value <= high)) {
      throw new Error(`${what} is a number from ${low} to ${high}`);
    }
  };
  inRange(input.ph, 0, 14, 'pH');
  inRange(input.organicMatter, 0, 100, 'Organic matter');
  for (const [value, what] of [[input.nitrogenPpm, 'Nitrogen'], [input.phosphorusPpm, 'Phosphorus'], [input.potassiumPpm, 'Potassium']] as const) {
    inRange(value, 0, 1_000_000, what);
  }
  const lab = input.method === 'lab' ? input.lab?.trim() : undefined;
  const note = input.note?.trim();
  return {
    areaId: input.areaId,
    date: input.date,
    method: input.method,
    ...Object.fromEntries(READINGS.filter(k => k !== 'texture' && input[k] !== undefined).map(k => [k, input[k]])),
    ...(texture && { texture }),
    ...(lab && { lab }),
    ...(note && { note }),
  };
}

export function planCreateSoilTest(areas: Area[], input: NewSoilTest, today: string, ctx: PlanContext): Change[] {
  const test: SoilTest = { id: ctx.newId(), createdAt: ctx.now, updatedAt: ctx.now, ...fields(areas, input, today) };
  return [{ store: 'soilTest', put: test }];
}

const liveTest = (tests: SoilTest[], id: string) => {
  const test = tests.find(t => t.id === id && !t.deletedAt);
  if (!test) throw new Error('That soil test does not exist');
  return test;
};

export function planUpdateSoilTest(
  tests: SoilTest[],
  areas: Area[],
  id: string,
  input: NewSoilTest,
  today: string,
  ctx: PlanContext,
): Change[] {
  const old = liveTest(tests, id);
  // The form holds the whole test, so a reading it leaves out is gone.
  return [{ store: 'soilTest', put: { id, createdAt: old.createdAt, updatedAt: ctx.now, ...fields(areas, input, today) } }];
}

export function planDeleteSoilTest(tests: SoilTest[], id: string, ctx: PlanContext): Change[] {
  return [{ store: 'soilTest', put: { ...liveTest(tests, id), deletedAt: ctx.now, updatedAt: ctx.now } }];
}

/** An Area's tests, newest first (date, then entry order). */
export const testsOf = (tests: readonly SoilTest[], areaId: string) =>
  tests
    .filter(t => t.areaId === areaId && !t.deletedAt)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

/** The test an Area shows: its own latest, else its parent Area's (soil is inherited like the Zone). */
export function latestTest(
  tests: readonly SoilTest[],
  area: Area,
  areas: readonly Area[],
): { test: SoilTest; inheritedFrom?: Area } | undefined {
  const own = testsOf(tests, area.id)[0];
  if (own) return { test: own };
  const parent = areas.find(a => a.id === area.parentAreaId && !a.deletedAt);
  const inherited = parent && testsOf(tests, parent.id)[0];
  return parent && inherited ? { test: inherited, inheritedFrom: parent } : undefined;
}
