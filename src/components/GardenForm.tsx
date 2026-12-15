import { useState } from 'react';
import type { NewGarden } from '../db/planners';

const HARDINESS_ZONES = Array.from({ length: 13 }, (_, i) => [`${i + 1}a`, `${i + 1}b`]).flat();

interface GardenFormProps {
  title: string;
  submitLabel: string;
  initial: NewGarden;
  onSave: (garden: NewGarden) => Promise<unknown>;
  onCancel?: () => void;
  children?: React.ReactNode;
}

export default function GardenForm({
  title,
  submitLabel,
  initial,
  onSave,
  onCancel,
  children,
}: GardenFormProps) {
  const [name, setName] = useState(initial.name);
  const [zone, setZone] = useState(initial.hardinessZone);
  const [failure, setFailure] = useState<'quota' | 'other' | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFailure(null);
    try {
      await onSave({ name: name.trim() || 'My Garden', hardinessZone: zone });
    } catch (error) {
      console.error(error);
      setFailure((error as Error).name === 'QuotaExceededError' ? 'quota' : 'other');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card w-full max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      <div>
        <label className="label" htmlFor="garden-name">
          Garden name
        </label>
        <input
          id="garden-name"
          className="input"
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="hardiness-zone">
          Hardiness Zone
        </label>
        <select
          id="hardiness-zone"
          className="select"
          required
          value={zone}
          onChange={e => setZone(e.target.value)}
        >
          <option value="" disabled>
            Choose a zone
          </option>
          {HARDINESS_ZONES.map(z => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
      </div>
      {failure && (
        <p role="alert" className="text-sm text-red-300">
          Couldn't save, nothing changed.
          {failure === 'quota' && ' Free up space on this device first.'}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {failure ? 'Retry' : submitLabel}
      </button>
      {onCancel && (
        <button type="button" className="btn-secondary w-full" onClick={onCancel}>
          Cancel
        </button>
      )}
      {children}
    </form>
  );
}
