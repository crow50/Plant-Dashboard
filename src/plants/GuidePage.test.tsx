import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { plantGuides } from 'virtual:plant-guides';
import { signOff } from './guides';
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

  it('shows the source check beside the section it concerns, and says when nothing was compared', () => {
    at('/guides/lychee');
    const facts = screen.getByRole('region', { name: 'Facts' });
    expect(within(facts).getByRole('region', { name: 'Source check' }).textContent).toContain('Soil pH, highest');
    expect(within(facts).getByRole('region', { name: 'Source check' }).textContent).toContain('A flag does not stop you signing off.');
    cleanup();
    at('/guides/blackberry');
    expect(within(screen.getByRole('region', { name: 'Companions' })).getByRole('region', { name: 'Source check' }).textContent).toContain('do not agree');
  });
});
