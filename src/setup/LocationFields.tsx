// The Garden's location (issues #50, #55): a ZIP lookup, then the fallbacks. The zone picker always
// shows what will be saved, so nothing is stored that the owner has not seen.
import { useRef, useState } from 'react';
import type { NewGarden } from '../db/planners';
import { lookupZip, phonePosition } from './location';
import { HARDINESS_ZONES, STATE_ZONES } from './zones';

export type Location = Omit<NewGarden, 'name'>;

interface Props {
  value: Location;
  onChange: (value: Location) => void;
}

const PROBLEMS = {
  'not-found': "Couldn't find that ZIP code. Choose your zone below.",
  unreachable: "Couldn't reach the zone service. Choose your zone below.",
  'no-position': "Couldn't get this phone's location. Choose your zone below.",
};

export default function LocationFields({ value, onChange }: Props) {
  const [zip, setZip] = useState(value.zipCode ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | 'short-zip' | null>(null);
  const [askState, setAskState] = useState(false);
  const [state, setState] = useState('');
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
    if (!result.ok) return setProblem(result.reason);
    setAskState(false);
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
      // A position gives no zone: the state is asked for, and the guess confirmed.
      setZip('');
      setState('');
      setAskState(true);
      onChange({ hardinessZone: '', ...position, locationSource: 'device' });
    } catch (error) {
      console.error(error);
      if (request === latest.current) setProblem('no-position');
    }
    if (request === latest.current) setBusy(false);
  }

  function chooseState(name: string) {
    setState(name);
    onChange({ ...value, hardinessZone: STATE_ZONES[name] ?? '' });
  }

  function chooseZone(hardinessZone: string) {
    latest.current++;
    setBusy(false);
    setState('');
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
        </p>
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
        {state && value.hardinessZone && `A rough guess for ${state}. Change it if you know yours.`}
        {value.hardinessZone &&
          value.lat === undefined &&
          'No weather alerts until you add a ZIP code or your phone\'s location.'}
      </p>
    </div>
  );
}
