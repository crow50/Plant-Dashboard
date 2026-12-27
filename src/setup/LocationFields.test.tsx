import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LocationFields, { type Location } from './LocationFields';
import { resetZoneTable } from './location';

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

// phzmapi.org's whole table, as the phone fetches it, with two places in it.
const TABLE = {
  zipcodes: {
    '32601': { zone: '9a', coordinates: { lat: 29.653195, lon: -82.3244 } },
    '10001': { zone: '7b', coordinates: { lat: 40.75, lon: -73.99 } },
  },
};
/** What the zone service does. Never the real network. */
const zoneService = (mode: 'works' | 'down') =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (mode === 'down') throw new TypeError('offline');
      if (url.endsWith('/all.json')) return new Response(JSON.stringify(TABLE));
      return new Response('', { status: 404 });
    }),
  );
const here = () => phone(found => found({ coords: { latitude: 29.653195, longitude: -82.3244 } } as GeolocationPosition));

const tapPhone = () =>
  fireEvent.click(screen.getByRole('button', { name: "Use my phone's location" }));

describe('setting a location', () => {
  beforeEach(() => {
    resetZoneTable();
    zoneService('down'); // unless a test says otherwise
  });
  afterEach(() => {
    latest = { hardinessZone: '' };
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fills in the zone from the phone's location, with no state to pick, and the zone can still be changed", async () => {
    zoneService('works');
    here();
    render(<Held />);
    tapPhone();
    await vi.waitFor(() => expect(latest.hardinessZone).toBe('9a'));
    expect(latest).toEqual({ hardinessZone: '9a', lat: 29.65, lon: -82.32, locationSource: 'device' });
    expect(screen.queryByLabelText('State')).toBeNull();
    expect((screen.getByLabelText('Hardiness Zone') as HTMLSelectElement).value).toBe('9a');
    expect(screen.getByRole('status').textContent).toMatch(/Zone 9a, worked out from this phone's location\. The nearest ZIP code is 32601\. Change it/);
    // Still the owner's to change: the choice is kept, and so is the place.
    pick('Hardiness Zone', '8b');
    expect(latest).toEqual({ hardinessZone: '8b', lat: 29.65, lon: -82.32, locationSource: 'device' });
    expect(screen.getByRole('status').textContent).not.toContain('worked out');
  });

  it('never sends the position anywhere: only the whole table is asked for', async () => {
    zoneService('works');
    here();
    render(<Held />);
    tapPhone();
    await vi.waitFor(() => expect(latest.hardinessZone).toBe('9a'));
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(urls).toEqual(['https://phzmapi.org/all.json']);
  });

  it('works out the zone for typed coordinates too', async () => {
    zoneService('works');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    phone((_, refused) => refused!({ code: 1 } as GeolocationPositionError));
    render(<Held />);
    tapPhone();
    await screen.findByText(/Couldn't get this phone's location/);
    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '40.75' } });
    fireEvent.change(screen.getByLabelText('Longitude'), { target: { value: '73.99' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use these coordinates' }));
    await vi.waitFor(() => expect(latest.hardinessZone).toBe('7b'));
    expect(latest).toMatchObject({ lat: 40.75, lon: -73.99, locationSource: 'manual' });
    expect(screen.queryByLabelText('State')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('those coordinates');
  });

  it('when the zone service cannot be reached, says so and asks for the state, as before', async () => {
    here();
    render(<Held />);
    tapPhone();
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't reach the zone service to find your zone");
    await screen.findByLabelText('State');
    expect(latest).toEqual({ hardinessZone: '', lat: 29.65, lon: -82.32, locationSource: 'device' });
    pick('State', 'Florida');
    expect(latest.hardinessZone).toBe('9b');
  });

  it('when no zone is on record near the place, says so and asks for the state', async () => {
    zoneService('works');
    phone(found => found({ coords: { latitude: 51.5, longitude: -0.12 } } as GeolocationPosition));
    render(<Held />);
    tapPhone();
    expect((await screen.findByRole('alert')).textContent).toContain('No zone is on record near that location');
    await screen.findByLabelText('State');
    expect(latest.hardinessZone).toBe('');
  });

  it('drops the answer if the owner chose a zone while it was coming', async () => {
    zoneService('works');
    here();
    render(<Held />);
    tapPhone();
    pick('Hardiness Zone', '5a');
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(latest.hardinessZone).toBe('5a');
    expect(screen.getByRole('status').textContent).not.toContain('worked out');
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
  const typeCoordinates = async (lat: string, lon: string) => {
    pick('Latitude', lat);
    pick('Longitude', lon);
    fireEvent.click(screen.getByRole('button', { name: 'Use these coordinates' }));
    // The zone lookup that follows is quick here: the zone service is a stub.
    await new Promise(resolve => setTimeout(resolve, 20));
  };

  it('takes typed coordinates when the phone gives none, rounded', async () => {
    render(<Held />);
    expect(screen.queryByLabelText('Latitude')).toBeNull();
    await failPhone();
    await typeCoordinates(' 29.653195 ', '82.3244');
    expect(screen.getByRole('status').textContent).toContain('29.65° N, 82.32° W');
    expect(latest).toEqual({ hardinessZone: '', lat: 29.65, lon: -82.32, locationSource: 'manual' });
    pick('State', 'Florida');
    expect(latest).toMatchObject({ hardinessZone: '9b', lat: 29.65, locationSource: 'manual' });
  });

  it('keeps the state and zone when the same coordinates are used again', async () => {
    render(<Held />);
    await failPhone();
    await typeCoordinates('29.65', '82.32');
    pick('State', 'Florida');
    await typeCoordinates('29.65', '82.32');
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
      await typeCoordinates(lat, lon);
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
    await typeCoordinates('14.27', '170.7');
    expect(latest).toMatchObject({ lat: -14.27, lon: -170.7 });
    expect(screen.getByRole('status').textContent).toContain('14.27° S, 170.7° W');

    // Attu, past the date line.
    fireEvent.click(radio('North'));
    fireEvent.click(radio('East'));
    await typeCoordinates('52.9', '172.9');
    expect(latest).toMatchObject({ lat: 52.9, lon: 172.9 });
    await typeCoordinates('29.65', '82.32');
    expect(screen.getAllByRole('alert').map(a => a.textContent).join()).toContain('Choose W');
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
