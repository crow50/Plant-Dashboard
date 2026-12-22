// A guide's toxicity, people first (issue #128). The app words "none found" itself, so no guide
// can call a plant safe. No screen shows a Plant Guide yet; the guide page places this by the
// advisory.
import { ANIMALS } from './constants';
import type { GuideContent } from './schema';

const CONFIRM = 'make sure you know exactly which plant you have.';
const noneFound = (who: string) =>
  `None of our sources report this plant as toxic to ${who}. That isn't a guarantee, so ${CONFIRM}`;

const list = (items: readonly string[]) => new Intl.ListFormat('en', { type: 'disjunction' }).format(items);
const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

export default function Toxicity({ toxicity }: { toxicity: GuideContent['toxicity'] }) {
  // A Custom Plant Guide may have none.
  const { people, pets } = toxicity ?? {
    people: { status: 'none-found' },
    pets: { status: 'none-found', animals: undefined },
  };
  const covered = pets.animals;
  const missed = covered ? ANIMALS.filter(animal => !covered.includes(animal)) : [];
  const gap = missed.length > 0 && `Our sources don't cover ${list(missed)}.`;
  const reported = (who: string, note: string) => (
    <p>
      <strong>{who}:</strong> {note} {capitalised(CONFIRM)}
    </p>
  );

  return (
    <section className="space-y-2 text-sm text-garden-200">
      <h2 className="text-lg font-semibold text-white">Toxicity</h2>
      {people.status === 'none-found' && pets.status === 'none-found' ? (
        <p>{noneFound('people or pets')}</p>
      ) : (
        <>
          {people.status === 'reported' ? (
            reported('People', people.note)
          ) : (
            <p>{noneFound('people')}</p>
          )}
          {pets.status === 'reported' ? reported('Pets', pets.note) : <p>{noneFound('pets')}</p>}
        </>
      )}
      {gap && <p>{gap}</p>}
    </section>
  );
}
