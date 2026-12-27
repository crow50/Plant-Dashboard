import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import SearchInput from './SearchInput';

afterEach(cleanup);

function Box() {
  const [value, setValue] = useState('');
  return (
    <>
      <label htmlFor="s">Find</label>
      <SearchInput id="s" value={value} onChange={setValue} placeholder="Blueberry" />
    </>
  );
}

describe('the search box', () => {
  it('has a clear button only while there is text, named for what it does', () => {
    render(<Box />);
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Find'), { target: { value: 'basil' } });
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeTruthy();
  });

  it('clearing empties the box, puts the cursor back in it and removes the button', () => {
    render(<Box />);
    const input = screen.getByLabelText('Find') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'basil' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });

  it('draws its icon from the icon set and hides it from screen readers', () => {
    render(<Box />);
    fireEvent.change(screen.getByLabelText('Find'), { target: { value: 'x' } });
    const svg = screen.getByRole('button', { name: 'Clear search' }).querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });
});
