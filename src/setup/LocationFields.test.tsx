import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LocationFields, { type Location } from './LocationFields';

let latest: Location = { hardinessZone: '' };

function Held() {
  const [value, setValue] = useState<Location>({ hardinessZone: '' });
  return (
    <LocationFields
      value={value}
      onChange={next => {
        latest = next;
        setValue(next);
      }}
    />
  );
}

const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const phone = (getCurrentPosition: Geolocation['getCurrentPosition']) =>
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  });

const usePhone = () =>
  fireEvent.click(screen.getByRole('button', { name: "Use my phone's location" }));

describe('setting a location', () => {
  afterEach(() => {
    latest = { hardinessZone: '' };
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps a zone picked by hand, and says there is no weather for it', () => {
    render(<Held />);
    pick('Hardiness Zone', '7b');
    expect(latest).toEqual({ hardinessZone: '7b', locationSource: 'manual' });
    expect(screen.getByRole('status').textContent).toContain('No weather alerts');
  });

  it("asks the state after the phone's location, and offers a rough guess", async () => {
    phone(found =>
      found({ coords: { latitude: 29.653195, longitude: -82.3244 } } as GeolocationPosition),
    );
    render(<Held />);
    usePhone();

    await screen.findByLabelText('State');
    expect(latest.hardinessZone).toBe('');
    pick('State', 'Florida');

    expect(latest).toEqual({ hardinessZone: '9b', lat: 29.65, lon: -82.32, locationSource: 'device' });
    expect(screen.getByRole('status').textContent).toContain('rough guess for Florida');
  });

  it('leaves the zone alone when the phone will not say where it is', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    phone((_, refused) => refused!({ code: 1 } as GeolocationPositionError));
    render(<Held />);
    usePhone();
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't get");
    expect(latest).toEqual({ hardinessZone: '' });
  });

  it('drops a slow ZIP answer once the owner has picked a zone', async () => {
    let answer!: (response: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => (answer = resolve))));
    render(<Held />);
    pick('ZIP code (US)', '32601');
    fireEvent.click(screen.getByRole('button', { name: 'Find my zone' }));
    pick('Hardiness Zone', '5a');
    answer(new Response(JSON.stringify({ zone: '9a', coordinates: { lat: '1', lon: '1' } })));
    await new Promise(resolve => setTimeout(resolve));
    expect(latest.hardinessZone).toBe('5a');
  });
});
