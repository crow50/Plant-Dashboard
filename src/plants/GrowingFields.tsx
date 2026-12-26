// How a Plant is grown: in the ground, or in a container (issue #203). A container asks its size and
// material; the rest is optional and only matters where it differs from the Area (rain, the potting mix).
import { useState } from 'react';
import type { PlantContainer } from '../db/records';

type Shelter = '' | 'yes' | 'no';

/** The choice, as state and the fields to show it. `container` is undefined for a Plant in the ground. */
export function useGrowing(initial?: PlantContainer) {
  const [inContainer, setInContainer] = useState(initial !== undefined);
  const [size, setSize] = useState(initial?.size ?? '');
  const [material, setMaterial] = useState(initial?.material ?? '');
  const [shelter, setShelter] = useState<Shelter>(initial?.sheltered === undefined ? '' : initial.sheltered ? 'yes' : 'no');
  const [ph, setPh] = useState(initial?.ph?.toString() ?? '');
  const [texture, setTexture] = useState(initial?.texture ?? '');

  const container: PlantContainer | undefined = inContainer
    ? {
        ...(size.trim() && { size: size.trim() }),
        ...(material.trim() && { material: material.trim() }),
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
              <input id="container-size" className="input" placeholder="1 gallon" value={size} onChange={e => setSize(e.target.value)} />
            </div>
            <div className="flex-1">
              <label className="label" htmlFor="container-material">
                Container material
              </label>
              <input id="container-material" className="input" placeholder="Fabric" value={material} onChange={e => setMaterial(e.target.value)} />
            </div>
          </div>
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
