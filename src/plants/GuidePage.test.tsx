import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { plantGuides } from 'virtual:plant-guides';
import { signOff, tagLine } from './guides';
import GuidePage from './GuidePage';
import GuidesPage from './GuidesPage';

afterEach(cleanup);

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:guideId" element={<GuidePage />} />
      </Routes>
    </MemoryRouter>,
  );

const rows = () => within(screen.getByRole('list', { name: 'Plant Guides' })).queryAllByRole('link');

describe('the Guides screen', () => {
  it('lists every built-in guide', () => {
    at('/guides');
    expect(rows()).toHaveLength(plantGuides.length);
  });

  it('says how far a guide is reviewed in one line, and nothing at all when none is', () => {
    at('/guides');
    const card = (name: string) => rows().find(row => row.textContent?.startsWith(name))!;
    expect(card('African blue basil').textContent).not.toMatch(/Reviewed|not yet|signed off/);
    const partly = plantGuides.find(g => signOff(g) === 'part')!;
    expect(card(partly.name).textContent).toMatch(/Reviewed [12] of 3 sections/);
    expect(screen.queryAllByText(/: not yet/)).toHaveLength(0);
    // The filters stay.
    expect(screen.getByRole('button', { name: /^Partly signed off/ })).toBeTruthy();
  });

  it('shows the same tags, layer first, on the list card and on the guide page', () => {
    // The page once left the layer out of the line and put it in a tile ("Vine" vanished from Butterfly pea).
    const butterfly = plantGuides.find(g => g.id === 'butterfly-pea')!;
    expect(tagLine(butterfly)).toBe('Vine · Tea · Nitrogen fixer · Ornamental');
    at('/guides');
    const tagsOnCard = new Map(rows().map(row => [row.querySelector('span.font-medium')!.textContent, row.querySelectorAll('span.block')[1].textContent]));
    cleanup();
    for (const guide of plantGuides.filter((_, i) => i % 9 === 0).concat(butterfly)) {
      at(`/guides/${guide.id}`);
      const onPage = screen.getByRole('heading', { level: 1, name: guide.name }).parentElement!.querySelector('p')!.textContent;
      expect(onPage, guide.id).toBe(tagLine(guide));
      expect(tagsOnCard.get(guide.name), guide.id).toBe(onPage);
      expect(onPage!.startsWith(`${guide.layer[0].toUpperCase()}${guide.layer.slice(1).replace(/-/g, ' ')}`), guide.id).toBe(true);
      // The layer is in the tags, so it is not a second time in the facts grid.
      expect(document.querySelector('dl')!.textContent, guide.id).not.toContain('Layer');
      cleanup();
    }
  }, 60_000);

  it('narrows by sign-off state and by search', () => {
    at('/guides');
    fireEvent.click(screen.getByRole('button', { name: /^Partly signed off/ }));
    expect(rows()).toHaveLength(plantGuides.filter(g => signOff(g) === 'part').length);
    fireEvent.change(screen.getByLabelText('Search by name, use or layer'), { target: { value: 'no such plant' } });
    expect(screen.getByText('No guide matches that.')).toBeTruthy();
  });

  it('opens every guide on its own, with its sources and three sign-off lines', () => {
    for (const guide of plantGuides) {
      at(`/guides/${guide.id}`);
      expect(screen.getByRole('heading', { level: 1, name: guide.name })).toBeTruthy();
      for (const title of ['Facts', 'Feeding', 'Companions']) {
        const section = screen.getByRole('region', { name: title });
        expect(section.textContent).toMatch(/Not reviewed yet\.|Reviewed by .+, at revision \d+\./);
      }
      expect(within(screen.getByRole('region', { name: 'Sources' })).getAllByRole('listitem')).toHaveLength(guide.sources.length);
      cleanup();
    }
  }, 60_000);

  it('shows a feeding amount only on a guide whose feeding is reviewed', () => {
    const reviewed = plantGuides.find(g => g.reviews.feeding && g.maxRate)!;
    at(`/guides/${reviewed.id}`);
    expect(screen.getByRole('region', { name: 'Feeding' }).textContent).toContain('Most at once');
    cleanup();
    for (const guide of plantGuides.filter(g => !g.reviews.feeding)) {
      at(`/guides/${guide.id}`);
      expect(screen.getByRole('region', { name: 'Feeding' }).textContent, guide.id).not.toContain('Most at once');
      cleanup();
    }
  }, 60_000);

  it('puts a small marker beside each flagged fact, and a tap opens its source detail', () => {
    at('/guides/lychee');
    const facts = screen.getByRole('region', { name: 'Facts' });
    const marker = within(facts).getByRole('button', { name: /^Source check: .*Soil pH, highest/ });
    expect(marker.getAttribute('aria-expanded')).toBe('false');
    expect(within(facts).queryByText(/The guide says/)).toBeNull();
    fireEvent.click(marker);
    expect(marker.getAttribute('aria-expanded')).toBe('true');
    const detail = document.getElementById(marker.getAttribute('aria-controls')!)!;
    expect(detail.textContent).toContain('Soil pH, highest');
    fireEvent.click(marker);
    expect(document.getElementById(marker.getAttribute('aria-controls')!)).toBeNull();
    // The marker sits in the Soil pH tile, not in a boxed panel.
    expect(marker.closest('div')?.textContent).toContain('Soil pH');
    expect(screen.queryByRole('region', { name: 'Source check' })).toBeNull();
  });

  it('says in the section\'s one review line how many flags there are, and that they never stop a sign-off', () => {
    at('/guides/lychee');
    expect(screen.getByRole('region', { name: 'Facts' }).textContent).toMatch(/Facts: .*\d+ source flags? to look at; a flag does not stop you signing off\./);
    cleanup();
    at('/guides/blackberry');
    const companions = screen.getByRole('region', { name: 'Companions' });
    expect(within(companions).getAllByRole('button', { name: /^Source check: Neighbour: / }).length).toBeGreaterThan(0);
    expect(companions.textContent).toMatch(/Companions: .*source flags? to look at/);
  });

  it('reads description first, then the key facts, then the sections that fold', () => {
    const guide = plantGuides.find(g => g.id === 'african-blue-basil')!;
    at(`/guides/${guide.id}`);
    const text = document.body.textContent ?? '';
    expect(text.indexOf(guide.description!.slice(0, 40))).toBeGreaterThan(-1);
    expect(text.indexOf(guide.description!.slice(0, 40))).toBeLessThan(text.indexOf('Hardiness Zones'));
    expect(text.indexOf('Hardiness Zones')).toBeLessThan(text.indexOf('Care and schedule'));
    const folds = [...document.querySelectorAll('details')].map(d => [d.querySelector('summary')!.textContent!.trim(), d.open] as const);
    expect(folds.map(([title]) => title)).toEqual(expect.arrayContaining(['Care and schedule', 'Toxicity', 'Feeding', 'Companions', 'Sources']));
    for (const [title, open] of folds) expect(open, title).toBe(title === 'Care and schedule');
    // Each section is signed off in one line at its end.
    for (const title of ['Facts', 'Feeding', 'Companions']) {
      const paragraphs = [...screen.getByRole('region', { name: title }).querySelectorAll('p')];
      expect(paragraphs[paragraphs.length - 1].textContent, title).toMatch(new RegExp(`^${title}: (Not reviewed yet|Reviewed by)`));
    }
  });

  it('does not send a reader to the raw guide file, and does not point a reviewer at one either', () => {
    for (const id of ['lychee', 'african-blue-basil']) {
      at(`/guides/${id}`);
      expect(document.querySelector('a[href*=".yaml"]'), id).toBeNull();
      expect(document.body.textContent).not.toMatch(/\.yaml|guide file/i);
      cleanup();
    }
  });

  it('leaves a fact out of the grid when the guide has none, rather than saying Not set', () => {
    at('/guides/african-blue-basil');
    const grid = document.querySelector('dl')!;
    expect(grid.textContent).not.toContain('Not set');
  });
});
