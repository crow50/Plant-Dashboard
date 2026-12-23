// Where the Garden is (issue #50): US only, looked up once, never on launch.
import { HARDINESS_ZONES } from './zones';

export interface ZipLocation {
  zone: string;
  lat: number;
  lon: number;
}

export type ZipResult =
  | ({ ok: true } & ZipLocation)
  | { ok: false; reason: 'not-found' | 'unreachable' };

const TIMEOUT_MS = 10_000;

/** About a kilometre: enough for weather, and no closer to the house than that. */
export const roundCoordinate = (value: number) => Math.round(value * 100) / 100;

export async function lookupZip(zip: string): Promise<ZipResult> {
  try {
    const response = await fetch(`https://phzmapi.org/${encodeURIComponent(zip)}.json`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { ok: false, reason: 'not-found' };
    if (!response.ok) return { ok: false, reason: 'unreachable' };
    const body = (await response.json()) as {
      zone?: unknown;
      coordinates?: { lat?: unknown; lon?: unknown };
    };
    const zone = String(body.zone);
    const lat = Number.parseFloat(String(body.coordinates?.lat));
    const lon = Number.parseFloat(String(body.coordinates?.lon));
    // An answer the app cannot use is the same to the owner as none.
    if (!HARDINESS_ZONES.includes(zone) || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) {
      return { ok: false, reason: 'not-found' };
    }
    return { ok: true, zone, lat: roundCoordinate(lat), lon: roundCoordinate(lon) };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}

export function phonePosition() {
  return new Promise<{ lat: number; lon: number }>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('No location on this device'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ lat: roundCoordinate(coords.latitude), lon: roundCoordinate(coords.longitude) }),
      reject,
      { timeout: TIMEOUT_MS },
    );
  });
}
