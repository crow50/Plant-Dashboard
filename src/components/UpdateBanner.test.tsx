import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const reload = vi.fn(async () => {});
vi.mock('../pwa/update', async () => {
  const { signal } = await import('../pwa/signal');
  return { updateReady: signal(true), reloading: signal<'idle' | 'working' | 'stuck'>('idle'), reloadIntoNewest: () => reload() };
});

import { reloading } from '../pwa/update';
import UpdateBanner from './UpdateBanner';

afterEach(() => {
  cleanup();
  act(() => reloading.set('idle'));
});

describe('the update bar', () => {
  it('offers Reload, and says Update ready', () => {
    render(<UpdateBanner />);
    expect(screen.getByRole('status').textContent).toContain('Update ready');
    expect((screen.getByRole('button', { name: 'Reload' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a tap is answered at once: the bar says it is updating and the button is busy and cannot be tapped again', () => {
    render(<UpdateBanner />);
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalledOnce();
    act(() => reloading.set('working'));
    expect(screen.getByRole('status').textContent).toContain('Updating');
    const button = screen.getByRole('button', { name: 'Reloading…' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  it('when it takes long, says so and says what to do', () => {
    render(<UpdateBanner />);
    act(() => reloading.set('stuck'));
    expect(screen.getByRole('status').textContent).toMatch(/Still working.*close the app from your recent apps/);
  });
});
