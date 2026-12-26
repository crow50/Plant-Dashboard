import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Meeting } from '../areas/neighbours';
import FitCheck, { PhBar, type FitCheckProps } from './FitCheck';
import type { GuideView } from './guides';

const guide = { id: 'blueberry', name: 'Blueberry', soilPh: { min: 4, max: 5.5 }, advisory: 'Needs acid soil.' } as GuideView;
const other = (id: string, name: string) => ({ id, name }) as GuideView;
const clash: Meeting = { key: 'blueberry|lavender', other: other('lavender', 'Lavender'), kind: 'bad', reason: 'Wants alkaline soil', evidence: 'documented' };
const pairing: Meeting = { key: 'basil|blueberry', other: other('basil', 'Basil'), kind: 'good', reason: 'Lore says so', evidence: 'folk' };

const props = (over: Partial<FitCheckProps> = {}): FitCheckProps => ({
  guide,
  areaName: 'Berry row',
  meetings: [],
  ph: 5,
  betterAreas: [],
  guildOffer: false,
  concern: false,
  onPickArea: vi.fn(),
  onMakeGuild: vi.fn(),
  ...over,
});

describe('the pH bar', () => {
  afterEach(cleanup);

  it('says where the Soil Test falls against the range', () => {
    render(<PhBar guide={guide} ph={5} from="Berry row's latest soil test" />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Blueberry likes pH 4 to 5.5. Soil test pH 5, inside that range.');
    expect(screen.queryByText("Blueberry likes pH 4 to 5.5. Berry row's latest soil test has pH 5, inside that range.")).not.toBeNull();
    cleanup();
    render(<PhBar guide={guide} ph={7.1} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Soil test pH 7.1, outside that range');
    expect(screen.queryByText(/The Area has pH 7.1, outside that range/)).not.toBeNull();
  });

  it('says so with no Soil Test, and with no range', () => {
    render(<PhBar guide={guide} />);
    expect(screen.queryByText(/No soil test with a pH in this Area/)).not.toBeNull();
    cleanup();
    render(<PhBar guide={{ name: 'Basil' }} ph={6} />);
    expect(screen.queryByText('This guide gives no pH range.')).not.toBeNull();
  });
});

describe('the Fit check card', () => {
  afterEach(cleanup);

  it('has no concerns and nothing to offer when nothing clashes and the pH fits', () => {
    render(<FitCheck {...props()} />);
    expect(screen.queryByText('No concerns')).not.toBeNull();
    expect(screen.queryByText('No known relationships here.')).not.toBeNull();
    expect(screen.queryByText('Needs acid soil.')).not.toBeNull();
    expect(screen.queryByText('Fits better in')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('names a clash and a pairing in its own words, and offers better Areas only on a concern', () => {
    const onPickArea = vi.fn();
    render(<FitCheck {...props({ meetings: [clash, pairing], concern: true, betterAreas: [{ id: 'a2', name: 'Acid bed' }], onPickArea })} />);
    expect(screen.queryByText('Worth a look')).not.toBeNull();
    const lines = [...screen.getByLabelText('Fit check').querySelectorAll('p')].map(p => p.textContent);
    expect(lines).toContain('✕ Lavender (poor neighbours): Wants alkaline soil (documented)');
    expect(lines).toContain('♥ Basil (often grown together): Lore says so (garden lore)');
    fireEvent.click(screen.getByRole('button', { name: 'Acid bed' }));
    expect(onPickArea).toHaveBeenCalledWith('a2');
    cleanup();
    render(<FitCheck {...props({ betterAreas: [{ id: 'a2', name: 'Acid bed' }], concern: false })} />);
    expect(screen.queryByRole('button', { name: 'Acid bed' })).toBeNull();
  });

  it('offers to make the Area a Guild when a pairing exists, and only then', () => {
    const onMakeGuild = vi.fn();
    render(<FitCheck {...props({ meetings: [pairing], guildOffer: true, onMakeGuild })} />);
    fireEvent.click(screen.getByRole('button', { name: '1 pairing here: turn Berry row into a Guild?' }));
    expect(onMakeGuild).toHaveBeenCalled();
    cleanup();
    render(<FitCheck {...props({ meetings: [pairing], guildOffer: false })} />);
    expect(screen.queryByText(/turn Berry row into a Guild/)).toBeNull();
  });
});
