// The Garden's location (issues #50, #55): a ZIP lookup, then the fallbacks. The zone picker always
// shows what will be saved, so nothing is stored that the owner has not seen.
import { useRef, useState } from 'react';
import type { NewGarden } from '../db/planners';
import CoordinateField from './CoordinateField';
import {
  lookupZip,
  phonePosition,
  readCoordinates,
  writeCoordinates,
  type EastWest,
  type NorthSouth,
} from './location';
import { HARDINESS_ZONES, STATE_ZONES } from './zones';

export type Location = Omit<NewGarden, 'name'>;

interface Props {
  value: Location;
  onChange: (value: Location) => void;
}

const PROBLEMS = {
  'not-found': "Couldn't find that ZIP code. Choose your zone below.",
  unreachable: "Couldn't reach the zone service. Choose your zone below.",
  'no-position': "Couldn't get this phone's location.",
};

export default function LocationFields({ value, onChange }: Props) {
  const [zip, setZip] = useState(value.zipCode ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | 'short-zip' | null>(null);
  const [askState, setAskState] = useState(false);
  const [state, setState] = useState('');
  // Offered when the phone gives no position and the owner has given neither a ZIP nor a zone.
  const [offerCoordinates, setOfferCoordinates] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  // Every US state is north and west of zero; the Zones are a US scale.
  const [northSouth, setNorthSouth] = useState<NorthSouth>('N');
  const [eastWest, setEastWest] = useState<EastWest>('W');
  const [coordinateProblem, setCoordinateProblem] = useState<string | null>(null);
  const typing = offerCoordinates && !zip;
  // Counts what the owner has done, so that a slow answer to an earlier question is dropped.
  const latest = useRef(0);

  async function findZone() {
    setProblem(null);
    if (!/^\d{5}$/.test(zip)) return setProblem('short-zip');
    const request = ++latest.current;
    setBusy(true);
    const result = await lookupZip(zip);
    if (request !== latest.current) return;
    setBusy(false);
    if (!result.ok) {
      // What an earlier ZIP gave is not this one's: clear it rather than save it unnoticed.
      if (value.locationSource === 'zip' && value.zipCode !== zip) onChange({ hardinessZone: '' });
      return setProblem(result.reason);
    }
    setAskState(false);
    setOfferCoordinates(false);
    onChange({
      hardinessZone: result.zone,
      zipCode: zip,
      lat: result.lat,
      lon: result.lon,
      locationSource: 'zip',
    });
  }

  async function askPhone() {
    setProblem(null);
    const request = ++latest.current;
    setBusy(true);
    try {
      const position = await phonePosition();
      if (request !== latest.current) return;
      setOfferCoordinates(false);
      setPosition(position, 'device');
    } catch (error) {
      console.error(error);
      if (request === latest.current) {
        setProblem('no-position');
        setOfferCoordinates(!zip && !value.hardinessZone);
      }
    }
    if (request === latest.current) setBusy(false);
  }

  /** A position gives no zone: the state is asked for, and the guess confirmed. */
  function setPosition(position: { lat: number; lon: number }, locationSource: 'device' | 'manual') {
    setZip('');
    setState('');
    setAskState(true);
    onChange({ hardinessZone: '', ...position, locationSource });
  }

  function applyCoordinates() {
    const read = readCoordinates(latitude, northSouth, longitude, eastWest);
    if (!read.ok) return setCoordinateProblem(read.message);
    latest.current++;
    setCoordinateProblem(null);
    setProblem(null);
    // The same place again: the state and zone chosen for it stand.
    if (value.locationSource === 'manual' && value.lat === read.lat && value.lon === read.lon) return;
    setPosition({ lat: read.lat, lon: read.lon }, 'manual');
  }

  // Enter uses the coordinates rather than submitting the form.
  const onCoordinateKey = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    applyCoordinates();
  };

  function chooseState(name: string) {
    setState(name);
    onChange({ ...value, hardinessZone: STATE_ZONES[name] ?? '' });
  }

  function chooseZone(hardinessZone: string) {
    latest.current++;
    setBusy(false);
    setState('');
    setOfferCoordinates(false);
    setProblem(null);
    const hasPosition = value.lat !== undefined;
    onChange({ ...value, hardinessZone, locationSource: hasPosition ? value.locationSource : 'manual' });
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="zip-code">
          ZIP code (US)
        </label>
        <div className="flex gap-2">
          <input
            id="zip-code"
            className="input"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={zip}
            onChange={event => {
              latest.current++;
              setBusy(false);
              setZip(event.target.value.trim());
            }}
            // Enter looks the ZIP up rather than submitting a form with no zone.
            onKeyDown={event => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              void findZone();
            }}
          />
          <button
            type="button"
            className="btn-secondary shrink-0"
            disabled={busy || !zip}
            onClick={() => void findZone()}
          >
            Find my zone
          </button>
        </div>
        <p className="mt-1 text-xs text-garden-300">Looked up at phzmapi.org.</p>
      </div>
      <button
        type="button"
        className="text-sm text-garden-300 underline"
        disabled={busy}
        onClick={() => void askPhone()}
      >
        Use my phone's location
      </button>

      {problem && (
        <p role="alert" className="text-sm text-amber-200">
          {problem === 'short-zip' ? 'A ZIP code is 5 digits.' : PROBLEMS[problem]}
          {problem === 'no-position' &&
            (typing ? ' Enter your coordinates, or choose your zone below.' : ' Choose your zone below.')}
        </p>
      )}

      {typing && (
        <fieldset className="space-y-2">
          <legend className="sr-only">Coordinates</legend>
          {/* The number keypad has no minus sign, so the direction is picked beside each number. */}
          <CoordinateField
            id="latitude"
            label="Latitude"
            placeholder="29.65"
            value={latitude}
            onChange={setLatitude}
            onKeyDown={onCoordinateKey}
            directions={[
              ['N', 'North'],
              ['S', 'South'],
            ]}
            direction={northSouth}
            onDirection={setNorthSouth}
          />
          <CoordinateField
            id="longitude"
            label="Longitude"
            placeholder="82.32"
            value={longitude}
            onChange={setLongitude}
            onKeyDown={onCoordinateKey}
            directions={[
              ['E', 'East'],
              ['W', 'West'],
            ]}
            direction={eastWest}
            onDirection={setEastWest}
          />
          {coordinateProblem && (
            <p role="alert" className="text-sm text-amber-200">
              {coordinateProblem}
            </p>
          )}
          <button type="button" className="btn-secondary w-full" onClick={applyCoordinates}>
            Use these coordinates
          </button>
        </fieldset>
      )}

      {askState && (
        <div>
          <label className="label" htmlFor="state">
            State
          </label>
          <select id="state" className="select" value={state} onChange={e => chooseState(e.target.value)}>
            <option value="" disabled>
              Choose your state
            </option>
            {Object.keys(STATE_ZONES).map(name => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="label" htmlFor="hardiness-zone">
          Hardiness Zone
        </label>
        <select
          id="hardiness-zone"
          className="select"
          required
          value={value.hardinessZone}
          onChange={e => chooseZone(e.target.value)}
        >
          <option value="" disabled>
            Choose a zone
          </option>
          {HARDINESS_ZONES.map(zone => (
            <option key={zone}>{zone}</option>
          ))}
        </select>
      </div>
      <p role="status" className="text-sm text-garden-200">
        {value.locationSource === 'manual' &&
          value.lat !== undefined &&
          `Coordinates set: ${writeCoordinates(value.lat, value.lon!)}. `}
        {value.locationSource === 'device' &&
          value.lat !== undefined &&
          !value.hardinessZone &&
          "Got this phone's location. Choose your state and the zone is guessed from it. "}
        {state && value.hardinessZone && `A rough guess for ${state}. Change it if you know yours.`}
        {value.hardinessZone &&
          value.lat === undefined &&
          'No weather alerts until you add a ZIP code or your phone\'s location.'}
      </p>
    </div>
  );
}
