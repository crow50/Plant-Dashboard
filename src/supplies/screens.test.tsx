import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { StoreContext } from '../db/react';
import type { NewSupply } from '../db/planners';
import { openGardenStore, type GardenStore } from '../db/store';

// The service worker's registration module only exists inside a build.
vi.mock('../pwa/update', () => ({
  updateReady: { useValue: () => false },
  reloading: { useValue: () => 'idle' },
  reloadIntoNewest: async () => {},
}));

let databases = 0;
let store: GardenStore;

beforeEach(async () => {
  store = await openGardenStore({ name: `test-shed-${++databases}` });
  await store.createGarden({ name: 'Back Forty', hardinessZone: '9b' });
});

afterEach(() => {
  cleanup();
  store.close();
  localStorage.clear();
});

const meal: NewSupply = { name: 'Feather meal', category: 'fertilizer', unit: 'kg', quantity: 3.75 };

const show = (path = '/shed') =>
  render(
    <StoreContext.Provider value={store}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </StoreContext.Provider>,
  );

/** Opens the page of a Supply already in the Shed. */
async function showSupply(input: NewSupply = meal) {
  const { id } = await store.createSupply(input);
  show(`/shed/${id}`);
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const supplies = () => store.getSnapshot('supply');
const stock = () => screen.getByTestId('stock').textContent;

describe('the Shed', () => {
  it('says what it is for while empty', () => {
    show();

    expect(screen.getByText(/how much of each you have left/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add Supply' })).toBeTruthy();
  });

  it('takes a new Supply with its N-P-K and density', async () => {
    show('/shed/new');

    type('Name', 'Feather meal');
    type('Quantity', '40');
    type('Unit', 'lb');
    type('N-P-K', '12-0-0');
    type('Weight', '120');
    click('Add to Shed');

    await waitFor(() => expect(supplies()).toHaveLength(1));
    expect(supplies()[0]).toMatchObject({
      name: 'Feather meal',
      category: 'fertilizer',
      quantity: 40,
      unit: 'lb',
      npk: { n: 12, p: 0, k: 0 },
    });
    expect(supplies()[0].density).toBeCloseTo(0.50721, 5);
    expect(await screen.findByRole('heading', { name: 'Feather meal' })).toBeTruthy();
    expect(stock()).toBe('40 lb');
    expect(screen.getByText('1 cup weighs 120 g')).toBeTruthy();
  });

  it('keeps nothing when the N-P-K cannot be read', async () => {
    show('/shed/new');

    type('Name', 'Feather meal');
    type('Quantity', '40');
    type('N-P-K', 'twelve');
    click('Add to Shed');

    expect((await screen.findByRole('alert')).textContent).toContain('10-10-10');
    expect(supplies()).toEqual([]);
  });

  it('counts a tool by hand', async () => {
    show('/shed/new');

    type('Name', 'Trowel');
    type('Category', 'tool');
    type('Quantity', '2');

    expect((screen.getByLabelText('Unit') as HTMLSelectElement).value).toBe('each');
    expect(screen.queryByLabelText('N-P-K')).toBeNull();
    expect(screen.queryByLabelText('Weight')).toBeNull();
  });

  it('saves no density from a field that was put away', async () => {
    show('/shed/new');

    type('Name', 'Plant labels');
    type('Quantity', '50');
    type('Weight', '120');
    type('Unit', 'each');
    click('Add to Shed');

    await waitFor(() => expect(supplies()).toHaveLength(1));
    expect(supplies()[0].density).toBeUndefined();
  });

  it('marks what has run out or is low', async () => {
    await store.createSupply({ ...meal, name: 'Empty', quantity: 0 });
    await store.createSupply({ ...meal, name: 'Short', quantity: 1, lowStockThreshold: 2 });
    await store.createSupply({ ...meal, name: 'Plenty', lowStockThreshold: 2 });

    show();

    const row = (name: string) => within(screen.getByRole('link', { name: new RegExp(name) }));
    expect(row('Empty').getByText('restock')).toBeTruthy();
    expect(row('Short').getByText('low')).toBeTruthy();
    expect(row('Plenty').queryByText(/restock|low/)).toBeNull();
  });
});

describe('a Supply in the Shed', () => {
  it('previews a restock in another unit, then adds it', async () => {
    await showSupply();

    click('Restock');
    type('Amount to add', '2');
    type('Unit of the amount', 'lb');
    expect(screen.getByRole('status').textContent).toBe('2 lb ≈ 0.91 kg. 4.66 kg after.');

    type('Bought on', '2026-03-01');
    click('Add');

    await waitFor(() => expect(stock()).toBe('4.66 kg'));
    expect(supplies()[0]).toMatchObject({ quantity: 4.657, purchaseDate: '2026-03-01' });
  });

  it('takes the exact number from a stocktake, and says restock at none', async () => {
    await showSupply();

    click('Stocktake');
    type('How much is there now (kg)', '0');
    click('Save count');

    await waitFor(() => expect(stock()).toBe('0 kg'));
    expect(screen.getByText('restock')).toBeTruthy();
  });

  it('asks how to change the unit, and what it weighs when converting to a volume', async () => {
    await showSupply();

    click('Change unit');
    type('New unit', 'L');
    const change = screen.getByRole('button', { name: 'Change stock unit' }) as HTMLButtonElement;
    expect(change.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Convert'));
    expect(change.disabled).toBe(true);

    type('Volume unit', 'L');
    type('Weight', '0.5');
    type('Weight unit', 'kg');
    expect(screen.getByRole('status').textContent).toBe('Stock becomes 7.5 L.');
    fireEvent.click(change);

    await waitFor(() => expect(stock()).toBe('7.5 L'));
    expect(supplies()[0]).toMatchObject({ unit: 'L', quantity: 7.5 });
    expect(supplies()[0].density).toBeCloseTo(0.5, 6);
  });

  it('still shows the weight it is using after the density field was put away', async () => {
    await showSupply();

    click('Change unit');
    type('New unit', 'L');
    fireEvent.click(screen.getByLabelText('Convert'));
    type('Weight', '500');
    type('New unit', 'lb');
    type('New unit', 'gal');

    expect((screen.getByLabelText('Weight') as HTMLInputElement).value).not.toBe('');
  });

  it('previews nothing from a weight below 0', async () => {
    await showSupply();

    click('Change unit');
    type('New unit', 'L');
    fireEvent.click(screen.getByLabelText('Convert'));
    type('Weight', '-500');

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps the numbers when the unit was picked wrongly', async () => {
    await showSupply({ ...meal, lowStockThreshold: 1 });

    click('Change unit');
    type('New unit', 'lb');
    fireEvent.click(screen.getByLabelText('I picked the wrong unit'));
    expect(screen.getByRole('status').textContent).toBe(
      'Stock becomes 3.75 lb, low-stock level 1 lb.',
    );
    click('Change stock unit');

    await waitFor(() => expect(stock()).toBe('3.75 lb'));
  });

  it('does not offer to convert to a count', async () => {
    await showSupply();

    click('Change unit');
    type('New unit', 'each');

    expect((screen.getByLabelText('Convert') as HTMLInputElement).disabled).toBe(true);
  });

  it('leaves the density exactly as it was when other fields are edited', async () => {
    await showSupply({ ...meal, density: 0.123456789 });

    fireEvent.click(screen.getByRole('link', { name: 'Edit' }));
    type('Name', 'Blood meal');
    click('Save');

    await waitFor(() => expect(supplies()[0].name).toBe('Blood meal'));
    expect(supplies()[0]).toMatchObject({ density: 0.123456789, quantity: 3.75, unit: 'kg' });
  });

  it('is deleted only after a second yes', async () => {
    await showSupply();

    click('Delete');
    expect(supplies()).toHaveLength(1);
    click('Yes, delete Feather meal');

    await waitFor(() => expect(supplies()).toEqual([]));
    expect(await screen.findByRole('heading', { name: 'Shed' })).toBeTruthy();
  });
});
