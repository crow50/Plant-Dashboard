import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GuideContent } from './schema';
import Toxicity from './Toxicity';

const BOTH =
  "None of our sources report this plant as toxic to people or pets. That isn't a guarantee, so make sure you know exactly which plant you have.";

const lines = (toxicity: GuideContent['toxicity']) => {
  const { container } = render(<Toxicity toxicity={toxicity} />);
  return [...container.querySelectorAll('p')].map(p => p.textContent);
};

describe('Toxicity', () => {
  afterEach(cleanup);

  it('words none-found itself, also for a guide that says nothing', () => {
    expect(lines(undefined)).toEqual([BOTH]);
    cleanup();
    expect(lines({ people: { status: 'none-found' }, pets: { status: 'none-found' } })).toEqual([BOTH]);
  });

  it('puts people first and reminds the reader to confirm the plant', () => {
    expect(
      lines({
        people: { status: 'reported', note: 'The sap irritates skin.' },
        pets: { status: 'none-found' },
      }),
    ).toEqual([
      'People: The sap irritates skin. Make sure you know exactly which plant you have.',
      "None of our sources report this plant as toxic to pets. That isn't a guarantee, so make sure you know exactly which plant you have.",
    ]);
  });

  it('names the animals the sources leave out', () => {
    expect(
      lines({
        people: { status: 'none-found' },
        pets: { status: 'none-found', animals: ['dogs', 'cats'] },
      }),
    ).toEqual([BOTH, "Our sources don't cover horses."]);
  });
});
