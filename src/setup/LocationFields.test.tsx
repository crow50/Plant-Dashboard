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

const tapPhone = () =>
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
    tapPhone();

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
    tapPhone();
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

  const failPhone = async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    phone((_, refused) => refused!({ code: 1 } as GeolocationPositionError));
    tapPhone();
    await screen.findByText(/Couldn't get this phone's location/);
  };
  const typeCoordinates = (lat: string, lon: string) => {
    pick('Latitude', lat);
    pick('Longitude', lon);
    fireEvent.click(screen.getByRole('button', { name: 'Use these coordinates' }));
  };

  it('takes typed coordinates when the phone gives none, rounded', async () => {
    render(<Held />);
    expect(screen.queryByLabelText('Latitude')).toBeNull();
    await failPhone();
    typeCoordinates(' 29.653195 ', '82.3244');
    expect(screen.getByRole('status').textContent).toContain('29.65° N, 82.32° W');
    expect(latest).toEqual({ hardinessZone: '', lat: 29.65, lon: -82.32, locationSource: 'manual' });
    pick('State', 'Florida');
    expect(latest).toMatchObject({ hardinessZone: '9b', lat: 29.65, locationSource: 'manual' });
  });

  it('keeps the state and zone when the same coordinates are used again', async () => {
    render(<Held />);
    await failPhone();
    typeCoordinates('29.65', '82.32');
    pick('State', 'Florida');
    typeCoordinates('29.65', '82.32');
    expect(latest).toMatchObject({ hardinessZone: '9b', lat: 29.65, lon: -82.32 });
    expect((screen.getByLabelText('State') as HTMLSelectElement).value).toBe('Florida');
  });

  it('clears what an earlier ZIP gave when another one fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.includes('32601')
          ? new Response(JSON.stringify({ zone: '9a', coordinates: { lat: '29.65', lon: '-82.32' } }))
          : new Response('', { status: 404 }),
      ),
    );
    render(<Held />);
    const find = (zip: string) => {
      pick('ZIP code (US)', zip);
      fireEvent.click(screen.getByRole('button', { name: 'Find my zone' }));
    };
    find('32601');
    await vi.waitFor(() => expect(latest.hardinessZone).toBe('9a'));
    find('00000');
    await screen.findByText(/Couldn't find that ZIP code/);
    expect(latest).toEqual({ hardinessZone: '' });
  });

  it('refuses coordinates that cannot be right, and keeps the location as it was', async () => {
    render(<Held />);
    await failPhone();
    for (const [lat, lon, message] of [
      ['', '82', 'Latitude'],
      ['91', '82', 'Latitude'],
      ['29', 'west', 'Longitude is a number'],
      ['29', '181', 'Longitude is a number'],
      // A sign is not read: the toggle says which way.
      ['29.65', '-82.32', 'Longitude is a number'],
    ]) {
      typeCoordinates(lat, lon);
      expect(screen.getAllByRole('alert').map(a => a.textContent).join()).toContain(message);
      expect(latest).toEqual({ hardinessZone: '' });
    }
  });

  it('starts at north and west, and takes the direction the owner picks', async () => {
    render(<Held />);
    await failPhone();
    const radio = (name: string) => screen.getByRole('radio', { name }) as HTMLInputElement;
    expect([radio('North').checked, radio('West').checked]).toEqual([true, true]);

    // American Samoa.
    fireEvent.click(radio('South'));
    typeCoordinates('14.27', '170.7');
    expect(latest).toMatchObject({ lat: -14.27, lon: -170.7 });
    expect(screen.getByRole('status').textContent).toContain('14.27° S, 170.7° W');

    // Attu, past the date line.
    fireEvent.click(radio('North'));
    fireEvent.click(radio('East'));
    typeCoordinates('52.9', '172.9');
    expect(latest).toMatchObject({ lat: 52.9, lon: 172.9 });
    typeCoordinates('29.65', '82.32');
    expect(screen.getByRole('alert').textContent).toContain('Choose W');
  });

  it('does not offer them once a ZIP or a zone is in', async () => {
    render(<Held />);
    pick('ZIP code (US)', '32601');
    await failPhone();
    expect(screen.queryByLabelText('Latitude')).toBeNull();

    cleanup();
    render(<Held />);
    pick('Hardiness Zone', '7b');
    await failPhone();
    expect(screen.queryByLabelText('Latitude')).toBeNull();
  });

  it('takes the offer back when the owner picks a zone instead', async () => {
    render(<Held />);
    await failPhone();
    pick('Hardiness Zone', '7b');
    expect(screen.queryByLabelText('Latitude')).toBeNull();
  });
});
