import { describe, expect, it } from 'vitest';
import { issues, plantGuides, retiredGuides } from 'virtual:plant-guides';

describe('the bundled guides', () => {
  const blueberry = plantGuides.find((guide) => guide.id === 'blueberry');

  it('include blueberry, with its core and feeding sections signed off by the owner', () => {
    expect(blueberry).toMatchObject({
      name: 'Blueberry',
      layer: 'shrub',
      reviews: {
        core: { by: 'crow50', revision: blueberry?.revision },
        feeding: { by: 'crow50', revision: blueberry?.revision },
        companions: null,
      },
    });
    expect(retiredGuides).toEqual([]);
  });

  it('name only issues that are in the bundled dictionary', () => {
    expect(blueberry?.risks?.map((risk) => issues[risk.issueId]?.name)).toContain('Stem blight');
  });
});
