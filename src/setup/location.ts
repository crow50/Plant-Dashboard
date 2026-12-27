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

// The zone for a position (issue #275). phzmapi.org publishes every ZIP with its zone and centre in one file. The
// phone fetches that file and finds the nearest centre itself, so the position is never sent anywhere.

/** A ZIP centre further than this from the position is no guide to it (the Gulf, Canada, the open sea). */
export const NEAR_KM = 40;
const TABLE_TIMEOUT_MS = 20_000;
const KM_PER_DEGREE = 111.195;

interface ZipTable {
  zips: string[];
  zones: string[];
  lats: Float32Array;
  lons: Float32Array;
}

export type NearResult =
  | { ok: true; zone: string; zip: string; km: number }
  | { ok: false; reason: 'none-near' | 'unreachable' };

let table: Promise<ZipTable | null> | undefined;

/** Forgets the fetched table. For tests. */
export const resetZoneTable = () => {
  table = undefined;
};

async function fetchTable(): Promise<ZipTable | null> {
  try {
    const response = await fetch('https://phzmapi.org/all.json', { signal: AbortSignal.timeout(TABLE_TIMEOUT_MS) });
    if (!response.ok) return null;
    const body = (await response.json()) as { zipcodes?: Record<string, { zone?: unknown; coordinates?: { lat?: unknown; lon?: unknown } }> };
    if (typeof body.zipcodes !== 'object' || body.zipcodes === null) return null;
    // Kept as plain arrays, not 40,000 objects: it is held for as long as the page is open.
    const zips: string[] = [];
    const zones: string[] = [];
    const lat: number[] = [];
    const lon: number[] = [];
    for (const [zip, entry] of Object.entries(body.zipcodes)) {
      const zone = String(entry?.zone);
      const y = Number(entry?.coordinates?.lat);
      const x = Number(entry?.coordinates?.lon);
      if (!HARDINESS_ZONES.includes(zone) || !(Math.abs(y) <= 90) || !(Math.abs(x) <= 180)) continue;
      zips.push(zip);
      zones.push(zone);
      lat.push(y);
      lon.push(x);
    }
    return zips.length > 0 ? { zips, zones, lats: Float32Array.from(lat), lons: Float32Array.from(lon) } : null;
  } catch {
    return null;
  }
}

/** The zone and ZIP of the ZIP centre nearest a position, found on this phone. */
export async function zoneNear(lat: number, lon: number): Promise<NearResult> {
  table ??= fetchTable();
  const found = await table;
  if (!found) {
    table = undefined; // so the next try asks again
    return { ok: false, reason: 'unreachable' };
  }
  // A degree of longitude is shorter the further north: enough for a guess within a few kilometres.
  const scale = Math.cos((lat * Math.PI) / 180);
  let best = -1;
  let bestSquare = Infinity;
  for (let i = 0; i < found.zips.length; i++) {
    const north = lat - found.lats[i];
    const east = (lon - found.lons[i]) * scale;
    const square = north * north + east * east;
    if (square < bestSquare) {
      bestSquare = square;
      best = i;
    }
  }
  const km = Math.sqrt(bestSquare) * KM_PER_DEGREE;
  if (best < 0 || km > NEAR_KM) return { ok: false, reason: 'none-near' };
  return { ok: true, zone: found.zones[best], zip: found.zips[best], km };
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
