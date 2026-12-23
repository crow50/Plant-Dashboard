import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupZip } from './location';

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
