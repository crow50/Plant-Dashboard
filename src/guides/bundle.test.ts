import { describe, expect, it } from 'vitest';
import { issues, plantGuides, retiredGuides } from 'virtual:plant-guides';

describe('the bundled guides', () => {
  const blueberry = plantGuides.find((guide) => guide.id === 'blueberry');

  it('include blueberry, with its feeding section signed off by the owner and its core waiting for a new sign-off', () => {
    expect(blueberry).toMatchObject({
      name: 'Blueberry',
      layer: 'shrub',
      // Adding its toxicity note (issue #128) cleared the core stamp; the feeding stamp is for revision 2.
      reviews: { core: null, feeding: { by: 'crow50', revision: 2 }, companions: null },
      toxicity: { people: { status: 'none-found' }, pets: { status: 'none-found' } },
    });
    expect(retiredGuides).toEqual([]);
  });

  it('name only issues that are in the bundled dictionary', () => {
    expect(blueberry?.risks?.map((risk) => issues[risk.issueId]?.name)).toContain('Stem blight');
  });
});
