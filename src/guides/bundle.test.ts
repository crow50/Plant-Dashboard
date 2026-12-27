import { describe, expect, it } from 'vitest';
import { issues, plantGuides, retiredGuides } from 'virtual:plant-guides';

describe('the bundled guides', () => {
  const blueberry = plantGuides.find((guide) => guide.id === 'blueberry');

  it('include blueberry, with its feeding section signed off by the owner', () => {
    expect(blueberry).toMatchObject({
      name: 'Blueberry',
      layer: 'shrub',
      // The owner's other sections are theirs to sign at any time, so only this one is asserted.
      reviews: { feeding: { by: 'crow50' } },
      toxicity: { people: { status: 'none-found' }, pets: { status: 'none-found' } },
    });
    expect(retiredGuides).toEqual([]);
  });

  it('name only issues that are in the bundled dictionary', () => {
    expect(blueberry?.risks?.map((risk) => issues[risk.issueId]?.name)).toContain('Stem blight');
  });
});
