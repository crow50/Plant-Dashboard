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

export type Coordinates =
  | { ok: true; lat: number; lon: number }
  | { ok: false; message: string };

export type NorthSouth = 'N' | 'S';
export type EastWest = 'E' | 'W';

/** Coordinates as a map writes them: degrees and a direction, with no minus sign. */
export const writeCoordinates = (lat: number, lon: number) =>
  `${Math.abs(lat)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon)}° ${lon < 0 ? 'W' : 'E'}`;

// No sign: the direction is chosen, not typed.
const degrees = (text: string) => (/^(\d+\.?\d*|\.\d+)$/.test(text.trim()) ? Number(text) : Number.NaN);

/** Coordinates typed by hand, for when the phone cannot give them (issue #68). US only. */
export function readCoordinates(
  latitude: string,
  northSouth: NorthSouth,
  longitude: string,
  eastWest: EastWest,
): Coordinates {
  const lat = degrees(latitude);
  const lon = degrees(longitude);
  if (!(lat <= 90)) {
    return { ok: false, message: 'Latitude is a number from 0 to 90, with N or S beside it.' };
  }
  if (!(lon <= 180)) {
    return { ok: false, message: 'Longitude is a number from 0 to 180, with E or W beside it.' };
  }
  // The likely slip is the wrong direction. Of the US, only the far Aleutians are east of 0.
  if (eastWest === 'E' && lon < 170) {
    return { ok: false, message: 'US longitudes are west, except past 170° E. Choose W.' };
  }
  return {
    ok: true,
    lat: roundCoordinate(northSouth === 'S' ? -lat : lat),
    lon: roundCoordinate(eastWest === 'W' ? -lon : lon),
  };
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
