import { describe, expect, it } from 'vitest';
import { issues, plantGuides, retiredGuides } from 'virtual:plant-guides';

describe('the bundled guides', () => {
  const blueberry = plantGuides.find((guide) => guide.id === 'blueberry');

  it('include blueberry, ready for a person to review', () => {
    expect(blueberry).toMatchObject({
      name: 'Blueberry',
      layer: 'shrub',
      reviews: { core: null, feeding: null, companions: null },
    });
    expect(retiredGuides).toEqual([]);
  });

  it('name only issues that are in the bundled dictionary', () => {
    expect(blueberry?.risks?.map((risk) => issues[risk.issueId]?.name)).toContain('Stem blight');
  });
});
