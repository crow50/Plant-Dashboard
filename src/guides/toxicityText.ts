// How a guide's toxicity is worded (issue #128), in one place: the app's guide pages and the agent API both use it, so they
// cannot say different things. The app words "none found" itself, so no guide can call a plant safe.
import { ANIMALS } from './constants';
import type { GuideContent } from './schema';

export const CONFIRM = 'make sure you know exactly which plant you have.';
const noneFound = (who: string) =>
  `None of our sources report this plant as toxic to ${who}. That isn't a guarantee, so ${CONFIRM}`;

const list = (items: readonly string[]) => new Intl.ListFormat('en', { type: 'disjunction' }).format(items);
const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The reminder as a sentence of its own. */
export const CONFIRM_SENTENCE = capitalised(CONFIRM);

/** One paragraph: a bold label (when the sources report something) and the words. */
export interface ToxicityParagraph {
  label?: 'People' | 'Pets';
  text: string;
}

/** What the guide page shows, in order: people first. A Custom Plant Guide may have none. */
export function toxicityParagraphs(toxicity: GuideContent['toxicity']): ToxicityParagraph[] {
  const { people, pets } = toxicity ?? {
    people: { status: 'none-found' },
    pets: { status: 'none-found', animals: undefined },
  };
  const covered = pets.animals;
  const missed = covered ? ANIMALS.filter(animal => !covered.includes(animal)) : [];
  const gap = missed.length > 0 ? [{ text: `Our sources don't cover ${list(missed)}.` }] : [];
  const reported = (label: 'People' | 'Pets', note: string): ToxicityParagraph => ({ label, text: `${note} ${CONFIRM_SENTENCE}` });

  if (people.status === 'none-found' && pets.status === 'none-found') {
    return [{ text: noneFound('people or pets') }, ...gap];
  }
  return [
    people.status === 'reported' ? reported('People', people.note) : { text: noneFound('people') },
    pets.status === 'reported' ? reported('Pets', pets.note) : { text: noneFound('pets') },
    ...gap,
  ];
}
