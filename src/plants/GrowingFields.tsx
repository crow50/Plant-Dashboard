// How a Plant is grown: in the ground, or in a container (issue #203). A container asks its size and
// material; the rest is optional and only matters where it differs from the Area (rain, the potting mix).
import { useState } from 'react';
import { CONTAINER_MATERIALS, CONTAINER_UNITS, type ContainerMaterial, type ContainerUnit, type PlantContainer } from '../db/records';

type Shelter = '' | 'yes' | 'no';

const UNIT_LABELS: Record<ContainerUnit, string> = {
  gallon: 'Gallons',
  liter: 'Liters',
  quart: 'Quarts',
  pint: 'Pints',
  inch: 'Inches across',
  cm: 'Centimeters across',
};

const MATERIAL_LABELS: Record<ContainerMaterial, string> = {
  fabric: 'Fabric',
  plastic: 'Plastic',
  clay: 'Clay (terracotta)',
  ceramic: 'Ceramic (glazed)',
  wood: 'Wood',
  metal: 'Metal',
  concrete: 'Concrete',
  other: 'Other',
};

/** The choice, as state and the fields to show it. `container` is undefined for a Plant in the ground. */
export function useGrowing(initial?: PlantContainer) {
  const [inContainer, setInContainer] = useState(initial !== undefined);
  const [amount, setAmount] = useState(initial?.size?.amount.toString() ?? '');
  const [unit, setUnit] = useState<ContainerUnit>(initial?.size?.unit ?? 'gallon');
  const [material, setMaterial] = useState<ContainerMaterial | ''>(initial?.material ?? '');
  // What an earlier version let the owner type, which the new boxes could not hold: kept, and shown.
  const [note, setNote] = useState(initial?.note ?? '');
  const [shelter, setShelter] = useState<Shelter>(initial?.sheltered === undefined ? '' : initial.sheltered ? 'yes' : 'no');
  const [ph, setPh] = useState(initial?.ph?.toString() ?? '');
  const [texture, setTexture] = useState(initial?.texture ?? '');

  const container: PlantContainer | undefined = inContainer
    ? {
        ...(amount.trim() !== '' && { size: { amount: Number(amount), unit } }),
        ...(material && { material }),
        ...(note && { note }),
        ...(shelter !== '' && { sheltered: shelter === 'yes' }),
        ...(ph.trim() !== '' && { ph: Number(ph) }),
        ...(texture.trim() && { texture: texture.trim() }),
      }
    : undefined;

  const fields = (
    <fieldset className="space-y-3">
      <legend className="label">How it is grown</legend>
      <div className="flex flex-wrap gap-4 text-garden-100">
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name="growing" checked={!inContainer} onChange={() => setInContainer(false)} />
          In the ground
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name="growing" checked={inContainer} onChange={() => setInContainer(true)} />
          In a container
        </label>
      </div>
      {inContainer && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="label" htmlFor="container-size">
                Container size
              </label>
              <input
                id="container-size"
                className="input"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                step={1}
                placeholder="5"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label className="label" htmlFor="container-unit">
                Unit
              </label>
              <select id="container-unit" className="select" value={unit} onChange={e => setUnit(e.target.value as ContainerUnit)}>
                {CONTAINER_UNITS.map(u => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="container-material">
              Container material
            </label>
            <select id="container-material" className="select" value={material} onChange={e => setMaterial(e.target.value as ContainerMaterial | '')}>
              <option value="">Not set</option>
              {CONTAINER_MATERIALS.map(m => (
                <option key={m} value={m}>
                  {MATERIAL_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
          {note && (
            <p className="card-sm flex flex-wrap items-center justify-between gap-2 p-3 text-sm text-garden-200">
              <span>From before, as you wrote it: “{note}”</span>
              <button type="button" className="btn-secondary" onClick={() => setNote('')}>
                Remove note
              </button>
            </p>
          )}
          <details className="space-y-3 text-sm text-garden-200">
            <summary className="flex min-h-11 cursor-pointer items-center underline">More about the container (optional)</summary>
            <div className="space-y-3 pt-3">
              <div>
                <label className="label" htmlFor="container-shelter">
                  Rain
                </label>
                <select id="container-shelter" className="select" value={shelter} onChange={e => setShelter(e.target.value as Shelter)}>
                  <option value="">Same as the Area</option>
                  <option value="yes">Under cover: rain does not reach it</option>
                  <option value="no">In the open: rain reaches it</option>
                </select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="label" htmlFor="container-ph">
                    Potting mix pH
                  </label>
                  <input id="container-ph" className="input" type="number" inputMode="decimal" step="any" min={0} max={14} value={ph} onChange={e => setPh(e.target.value)} />
                </div>
                <div className="flex-1">
                  <label className="label" htmlFor="container-texture">
                    Potting mix texture
                  </label>
                  <input id="container-texture" className="input" value={texture} onChange={e => setTexture(e.target.value)} />
                </div>
              </div>
              <p className="text-xs text-garden-300">What you set here is used before the Area's own rain and soil.</p>
            </div>
          </details>
        </div>
      )}
    </fieldset>
  );

  return { container, fields };
}
