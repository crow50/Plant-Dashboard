import { useState } from 'react';
import type { NewArea } from '../db/planners';
import type { Area, AreaKind } from '../db/records';
import { AREA_KINDS, kindLabel, kindPreset } from './areas';

const ZONES = [0, 1, 2, 3, 4, 5];

interface AreaFormProps {
  title: string;
  submitLabel: string;
  initial?: Area;
  /** Areas the new one may sit inside: top level, and not itself. */
  parents: Area[];
  initialParentId?: string;
  onSave: (input: NewArea) => Promise<unknown>;
  onCancel: () => void;
}

export default function AreaForm({
  title,
  submitLabel,
  initial,
  parents,
  initialParentId,
  onSave,
  onCancel,
}: AreaFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<AreaKind>(initial?.kind ?? 'bed');
  const [zone, setZone] = useState(initial?.permacultureZone?.toString() ?? '');
  const [sheltered, setSheltered] = useState(initial?.sheltered ?? kindPreset(kind).sheltered);
  const [frostFree, setFrostFree] = useState(initial?.frostFree ?? kindPreset(kind).frostFree);
  // Once the owner has chosen, changing the kind no longer decides it for them.
  const [chosen, setChosen] = useState({ sheltered: initial !== undefined, frostFree: initial !== undefined });
  const [parentId, setParentId] = useState(initial?.parentAreaId ?? initialParentId ?? '');
  const [size, setSize] = useState(initial?.containerSize ?? '');
  const [material, setMaterial] = useState(initial?.containerMaterial ?? '');
  const [ph, setPh] = useState(initial?.soil?.ph?.toString() ?? '');
  const [texture, setTexture] = useState(initial?.soil?.texture ?? '');
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function chooseKind(next: AreaKind) {
    setKind(next);
    if (!chosen.sheltered) setSheltered(kindPreset(next).sheltered);
    if (!chosen.frostFree) setFrostFree(kindPreset(next).frostFree);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFailure(null);
    const phValue = ph.trim() === '' ? undefined : Number(ph);
    const textureValue = texture.trim();
    try {
      await onSave({
        name,
        kind,
        sheltered,
        frostFree,
        ...(zone !== '' && { permacultureZone: Number(zone) }),
        ...(parentId && { parentAreaId: parentId }),
        containerSize: size.trim(),
        containerMaterial: material.trim(),
        ...((phValue !== undefined || textureValue) && {
          soil: { ...(phValue !== undefined && { ph: phValue }), ...(textureValue && { texture: textureValue }) },
        }),
      });
    } catch (error) {
      console.error(error);
      setFailure(
        (error as Error).name === 'QuotaExceededError'
          ? "Couldn't save, nothing changed. Free up space on this device first."
          : (error as Error).message || "Couldn't save, nothing changed.",
      );
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card w-full space-y-4 p-6">
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      <div>
        <label className="label" htmlFor="area-name">
          Name
        </label>
        <input
          id="area-name"
          className="input"
          required
          placeholder="Raised bed 3"
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="area-kind">
          Kind
        </label>
        <select
          id="area-kind"
          className="select"
          value={kind}
          onChange={e => chooseKind(e.target.value as AreaKind)}
        >
          {AREA_KINDS.map(k => (
            <option key={k} value={k}>
              {kindLabel(k)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="area-zone">
          Permaculture Zone
        </label>
        <select
          id="area-zone"
          className="select"
          value={zone}
          onChange={e => setZone(e.target.value)}
        >
          <option value="">{parentId ? 'Same as the Area it is in' : 'Not set'}</option>
          {ZONES.map(z => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-garden-300">
          0 to 5: how close it is to the house and how often you tend it. Zone 1 is the daily
          kitchen herbs; Zone 4 is the semi-wild woodlot.
        </p>
      </div>
      <div>
        <label className="flex items-center gap-2 text-garden-100">
          <input
            type="checkbox"
            checked={sheltered}
            onChange={e => {
              setSheltered(e.target.checked);
              setChosen(c => ({ ...c, sheltered: true }));
            }}
          />
          Sheltered
        </label>
        <p className="mt-1 text-xs text-garden-300">
          Rain does not reach it, so rain is never counted as watering here. A greenhouse, heated
          or not, is Sheltered.
        </p>
      </div>
      <div>
        <label className="flex items-center gap-2 text-garden-100">
          <input
            type="checkbox"
            checked={frostFree}
            onChange={e => {
              setFrostFree(e.target.checked);
              setChosen(c => ({ ...c, frostFree: true }));
            }}
          />
          Frost-free
        </label>
        <p className="mt-1 text-xs text-garden-300">
          Frost does not reach it: indoors, or a heated greenhouse. An unheated greenhouse is not
          Frost-free.
        </p>
      </div>
      {parents.length > 0 && (
        <div>
          <label className="label" htmlFor="area-parent">
            Inside
          </label>
          <select
            id="area-parent"
            className="select"
            value={parentId}
            onChange={e => setParentId(e.target.value)}
          >
            <option value="">Nothing, it stands on its own</option>
            {parents.map(p => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {kind === 'container' && (
        <>
          <div>
            <label className="label" htmlFor="area-size">
              Container size
            </label>
            <input
              id="area-size"
              className="input"
              placeholder="5 gal"
              value={size}
              onChange={e => setSize(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="area-material">
              Container material
            </label>
            <input
              id="area-material"
              className="input"
              placeholder="Terracotta"
              value={material}
              onChange={e => setMaterial(e.target.value)}
            />
          </div>
        </>
      )}
      <fieldset className="space-y-4">
        <legend className="label">Soil (optional)</legend>
        <div>
          <label className="label" htmlFor="area-ph">
            pH
          </label>
          <input
            id="area-ph"
            className="input"
            type="number"
            inputMode="decimal"
            min={0}
            max={14}
            step="0.1"
            value={ph}
            onChange={e => setPh(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="area-texture">
            Texture
          </label>
          <input
            id="area-texture"
            className="input"
            placeholder="Sandy loam"
            value={texture}
            onChange={e => setTexture(e.target.value)}
          />
        </div>
      </fieldset>
      {failure && (
        <p role="alert" className="text-sm text-red-300">
          {failure}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {failure ? 'Retry' : submitLabel}
      </button>
      <button type="button" className="btn-secondary w-full" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
