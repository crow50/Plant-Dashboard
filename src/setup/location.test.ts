import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupZip, NEAR_KM, resetZoneTable, zoneNear } from './location';

const answer = (status: number, body: unknown = {}) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));

describe('looking up a ZIP code', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gives the zone and rounded coordinates', async () => {
    // The shape phzmapi.org answers with.
    answer(200, { zone: '9a', coordinates: { lat: '29.653195', lon: '-82.3244' } });
    expect(await lookupZip('32601')).toEqual({ ok: true, zone: '9a', lat: 29.65, lon: -82.32 });
    expect(fetch).toHaveBeenCalledWith('https://phzmapi.org/32601.json', expect.anything());
  });

  it('says when the ZIP is not covered, or the answer is unusable', async () => {
    answer(404);
    expect(await lookupZip('00000')).toEqual({ ok: false, reason: 'not-found' });
    answer(200, { zone: 'nine', coordinates: {} });
    expect(await lookupZip('32601')).toEqual({ ok: false, reason: 'not-found' });
  });

  it('says when the service cannot be reached', async () => {
    answer(500);
    expect(await lookupZip('32601')).toEqual({ ok: false, reason: 'unreachable' });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    expect(await lookupZip('32601')).toEqual({ ok: false, reason: 'unreachable' });
  });
});

// Issue #275: the phone's position gives the zone with no ZIP typed. phzmapi.org publishes every ZIP with its zone and
// centre, so the phone finds the nearest one itself and the position goes nowhere.
const table = {
  zipcodes: {
    '32601': { zone: '9a', coordinates: { lat: 29.653195, lon: -82.3244 } }, // Gainesville
    '33101': { zone: '10b', coordinates: { lat: 25.78, lon: -80.2 } }, // Miami
    '10001': { zone: '7b', coordinates: { lat: 40.75, lon: -73.99 } }, // New York
    '99999': { zone: 'not a zone', coordinates: { lat: 29.66, lon: -82.33 } }, // unusable: skipped
  },
};

describe('finding the zone for a position, on the phone', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetZoneTable();
  });

  it('gives the zone and ZIP of the nearest ZIP centre, and sends no position anywhere', async () => {
    answer(200, table);
    expect(await zoneNear(29.65, -82.32)).toMatchObject({ ok: true, zone: '9a', zip: '32601' });
    expect(await zoneNear(25.8, -80.19)).toMatchObject({ ok: true, zone: '10b', zip: '33101' });
    // Only the whole table is fetched, once: a request for one place would say where the Garden is.
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith('https://phzmapi.org/all.json', expect.anything());
    expect(JSON.stringify(vi.mocked(fetch).mock.calls)).not.toMatch(/29\.65|82\.32/);
  });

  it('skips a ZIP whose zone the app does not know', async () => {
    answer(200, table);
    expect(await zoneNear(29.66, -82.33)).toMatchObject({ zip: '32601' });
  });

  it('says so when no ZIP is near, such as outside the US', async () => {
    answer(200, table);
    // Mid-Atlantic, and the Gulf of Mexico.
    expect(await zoneNear(40, -40)).toEqual({ ok: false, reason: 'none-near' });
    expect(NEAR_KM).toBeLessThanOrEqual(50);
  });

  it('says when the table cannot be had, and asks again next time', async () => {
    answer(500);
    expect(await zoneNear(29.65, -82.32)).toEqual({ ok: false, reason: 'unreachable' });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    expect(await zoneNear(29.65, -82.32)).toEqual({ ok: false, reason: 'unreachable' });
    answer(200, table);
    expect(await zoneNear(29.65, -82.32)).toMatchObject({ ok: true, zone: '9a' });
  });

  it('treats a table of the wrong shape as unreachable', async () => {
    answer(200, { nothing: 'useful' });
    expect(await zoneNear(29.65, -82.32)).toEqual({ ok: false, reason: 'unreachable' });
  });
});
