import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GuideView } from '../plants/guides';
import NeighboursPanel from './NeighboursPanel';
import type { Pair } from './neighbours';

const g = (id: string, name: string) => ({ id, name }) as GuideView;
const clash: Pair = { key: 'blueberry|lavender', guides: [g('blueberry', 'Blueberry'), g('lavender', 'Lavender')], kind: 'bad', reason: 'Lavender wants alkaline soil', evidence: 'documented' };
const lore: Pair = { key: 'basil|mint', guides: [g('basil', 'Basil'), g('mint', 'Mint')], kind: 'bad', reason: 'Mint spreads', evidence: 'folk' };
const pairing: Pair = { key: 'basil|rosemary', guides: [g('basil', 'Basil'), g('rosemary', 'Rosemary')], kind: 'good', reason: 'Both like sun', evidence: 'folk' };

const show = (pairs: Pair[], hidden: string[] = []) => {
  const onHide = vi.fn();
  const onShowHidden = vi.fn();
  render(<NeighboursPanel pairs={pairs} hidden={hidden} onHide={onHide} onShowHidden={onShowHidden} />);
  return { onHide, onShowHidden };
};

describe('the Neighbours panel', () => {
  afterEach(cleanup);

  it('counts clashes and pairings, clashes first, each with its reason and how well it is known', () => {
    show([clash, lore, pairing]);
    expect(screen.getByRole('button', { name: /Neighbours/ }).textContent).toContain('2 clashes · 1 pairing');
    const text = screen.getByLabelText('Neighbours').textContent ?? '';
    expect(text.indexOf('Blueberry ✕ Lavender')).toBeLessThan(text.indexOf('Basil ♥ Rosemary'));
    expect(text).toContain('Lavender wants alkaline soil (documented; poor neighbours)');
    expect(text).toContain('Mint spreads (garden lore; may not get along)');
    expect(text).toContain('Basil ♥ Rosemary often grown together: Both like sun (garden lore)');
  });

  it('hides one clash for the Area, and a pairing has no such button', () => {
    const { onHide } = show([clash, pairing]);
    expect(screen.getAllByRole('button', { name: 'I know, hide this' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'I know, hide this' }));
    expect(onHide).toHaveBeenCalledWith('blueberry|lavender');
  });

  it('leaves out a hidden clash, counts it, and shows it again on request', () => {
    const { onShowHidden } = show([clash, lore], ['blueberry|lavender']);
    expect(screen.getByRole('button', { name: /Neighbours/ }).textContent).toContain('1 clash · 0 pairings');
    expect(screen.queryByText(/Lavender wants alkaline soil/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show 1 hidden' }));
    expect(onShowHidden).toHaveBeenCalled();
  });

  it('says so when nothing is known, and when everything is hidden', () => {
    show([]);
    expect(screen.queryByText('Nothing known about the Plants here growing together.')).not.toBeNull();
    cleanup();
    show([clash], ['blueberry|lavender']);
    expect(screen.queryByText('Nothing to flag.')).not.toBeNull();
  });

  it('opens and closes', () => {
    show([clash]);
    fireEvent.click(screen.getByRole('button', { name: /Neighbours/ }));
    expect(screen.queryByText(/Lavender wants/)).toBeNull();
    expect(screen.getByRole('button', { name: /Neighbours/ }).getAttribute('aria-expanded')).toBe('false');
  });
});
