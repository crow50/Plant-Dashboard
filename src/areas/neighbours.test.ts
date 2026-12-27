import { describe, expect, it } from 'vitest';
import type { Plant } from '../db/records';
import type { GuideView } from '../plants/guides';
import { evidenceText, meets, pairKey, pairsIn, phFit, relation, wordBad, wordGood } from './neighbours';

const neighbour = (guideId: string, reason = `${guideId} reason`, evidence: 'documented' | 'folk' = 'documented') => ({ guideId, reason, evidence });
const guide = (id: string, over: Partial<GuideView> = {}) => ({ id, name: id[0].toUpperCase() + id.slice(1), ...over }) as GuideView;
const guides: Record<string, GuideView> = {
  blueberry: guide('blueberry', { badNeighbours: [neighbour('lavender', 'Lavender wants alkaline soil')], soilPh: { min: 4, max: 5.5 } }),
  lavender: guide('lavender', { soilPh: { min: 6.5, max: 8 } }),
  basil: guide('basil', { companions: [neighbour('rosemary', 'Both like sun', 'folk')] }),
  rosemary: guide('rosemary'),
  mint: guide('mint', { badNeighbours: [neighbour('basil', 'Mint spreads', 'folk')], companions: [neighbour('basil', 'Said to help', 'documented')] }),
};
const guideOf = (id: string) => guides[id];
const plant = (id: string, guideId: string, over: Partial<Plant> = {}) => ({ id, guideId, areaId: 'a', name: id, stage: 'vegetative', addedOn: '2026-01-01', createdAt: '', updatedAt: '', ...over }) as Plant;

describe('what two guides say about each other', () => {
  it('counts either side listing it', () => {
    expect(relation(guides.blueberry, guides.lavender)).toMatchObject({ kind: 'bad', reason: 'Lavender wants alkaline soil' });
    expect(relation(guides.lavender, guides.blueberry)).toMatchObject({ kind: 'bad' });
    expect(relation(guides.rosemary, guides.basil)).toMatchObject({ kind: 'good', evidence: 'folk' });
  });

  it('lets a bad neighbour beat a companion, and knows nothing of a guide with itself or a stranger', () => {
    expect(relation(guides.mint, guides.basil)).toMatchObject({ kind: 'bad', reason: 'Mint spreads' });
    expect(relation(guides.basil, guides.basil)).toBeUndefined();
    expect(relation(guides.basil, guides.lavender)).toBeUndefined();
    expect(relation(guides.basil, undefined)).toBeUndefined();
  });

  it('makes one key for a pair, whichever way round', () => {
    expect(pairKey('lavender', 'blueberry')).toBe('blueberry|lavender');
    expect(pairKey('blueberry', 'lavender')).toBe('blueberry|lavender');
  });
});

describe('the pairs in an Area', () => {
  it('lists clashes first, each pair once however many Plants, and leaves out removed and deleted Plants', () => {
    const plants = [
      plant('p1', 'basil'),
      plant('p2', 'rosemary'),
      plant('p3', 'blueberry'),
      plant('p4', 'blueberry'),
      plant('p5', 'lavender'),
      plant('p6', 'mint', { removedOn: '2026-02-01' }),
      plant('p7', 'mint', { deletedAt: '2026-02-01T00:00:00.000Z' }),
    ];
    const pairs = pairsIn(plants, guideOf);
    expect(pairs.map(p => [p.key, p.kind])).toEqual([
      ['blueberry|lavender', 'bad'],
      ['basil|rosemary', 'good'],
    ]);
    expect(pairs[1].guides.map(g => g.id).sort()).toEqual(['basil', 'rosemary']);
  });

  it('is empty with no relationships, and for a Plant whose guide is gone', () => {
    expect(pairsIn([plant('p1', 'basil'), plant('p2', 'lavender')], guideOf)).toEqual([]);
    expect(pairsIn([plant('p1', 'basil'), plant('p2', 'retired')], guideOf)).toEqual([]);
  });
});

describe('what a guide would meet in an Area', () => {
  it('names each other guide once, clashes first', () => {
    const here = [plant('p1', 'lavender'), plant('p2', 'lavender'), plant('p3', 'rosemary')];
    expect(meets(guides.blueberry, here, guideOf).map(m => [m.other.id, m.kind])).toEqual([['lavender', 'bad']]);
    expect(meets(guides.basil, here, guideOf).map(m => [m.other.id, m.kind])).toEqual([['rosemary', 'good']]);
    expect(meets(guides.basil, [], guideOf)).toEqual([]);
  });
});

describe('pH against a range', () => {
  it('is ok inside it, on both edges, off outside it, and unknown with either missing', () => {
    expect(phFit(guides.blueberry, 5)).toBe('ok');
    expect(phFit(guides.blueberry, 4)).toBe('ok');
    expect(phFit(guides.blueberry, 5.5)).toBe('ok');
    expect(phFit(guides.blueberry, 7.2)).toBe('off');
    expect(phFit(guides.blueberry, undefined)).toBe('unknown');
    expect(phFit(guides.basil, 6)).toBe('unknown');
  });
});

describe('the words', () => {
  it('are softer for garden lore and never say avoid', () => {
    expect(wordBad('folk')).toBe('may not get along');
    expect(wordBad('documented')).toBe('poor neighbours');
    expect(wordGood('folk')).toBe('often grown together');
    expect(wordGood('documented')).toBe('support each other');
    expect(evidenceText('folk')).toBe('garden lore');
    expect(evidenceText('documented')).toBe('documented');
    expect(`${wordBad('folk')} ${wordBad('documented')}`).not.toMatch(/avoid/i);
  });
});
