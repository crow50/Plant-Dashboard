// The second setup step (issue #55): pick a scale, untick what you do not have.
import { useState } from 'react';
import { kindLabel } from '../areas/areas';
import type { NewArea } from '../db/planners';
import { SCALES } from './starters';

/** What the owner has picked. Held by the setup screen, so that Back and Next keep it. */
export interface AreaChoice {
  scale: (typeof SCALES)[number] | null;
  unticked: string[];
}

interface Props {
  choice: AreaChoice;
  onChoice: (choice: AreaChoice) => void;
  onCreate: (areas: NewArea[]) => Promise<unknown>;
  onBack: () => void;
}

export default function StarterAreas({ choice, onChoice, onCreate, onBack }: Props) {
  const { scale, unticked } = choice;
  const [failure, setFailure] = useState<'quota' | 'other' | null>(null);
  const [saving, setSaving] = useState(false);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!scale) return;
    setSaving(true);
    setFailure(null);
    try {
      await onCreate(scale.areas.filter(area => !unticked.includes(area.name)));
    } catch (error) {
      console.error(error);
      setFailure((error as Error).name === 'QuotaExceededError' ? 'quota' : 'other');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={create} className="card w-full space-y-4 p-6">
      <h1 className="text-2xl font-semibold text-white">What are you growing?</h1>
      <fieldset className="space-y-2">
        <legend className="sr-only">How big is your Garden?</legend>
        {SCALES.map(option => (
          <label key={option.id} className="card-sm flex items-center gap-3 p-3 text-garden-100">
            <input
              type="radio"
              name="scale"
              checked={scale?.id === option.id}
              onChange={() => onChoice({ scale: option, unticked: [] })}
            />
            {option.title}
          </label>
        ))}
      </fieldset>

      {scale && (
        <fieldset className="space-y-2">
          <legend className="text-sm text-garden-200">
            Untick any Area you don't have. You can change them later.
          </legend>
          {scale.areas.map(area => (
            <label key={area.name} className="flex items-center gap-3 text-white">
              <input
                type="checkbox"
                checked={!unticked.includes(area.name)}
                onChange={event =>
                  onChoice({
                    scale,
                    unticked: event.target.checked
                      ? unticked.filter(n => n !== area.name)
                      : [...unticked, area.name],
                  })
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block">{area.name}</span>
                <span className="block text-sm text-garden-300">{kindLabel(area.kind)}</span>
              </span>
              <span className="badge bg-garden-700 text-garden-100">Zone {area.permacultureZone}</span>
            </label>
          ))}
          <p className="text-xs text-garden-300">
            Zone is the Permaculture Zone: 0 is indoors, higher is farther from the house.
          </p>
        </fieldset>
      )}

      {failure && (
        <p role="alert" className="text-sm text-red-300">
          Couldn't save, nothing changed.
          {failure === 'quota' && ' Free up space on this device first.'}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={!scale || saving}>
        {failure ? 'Retry' : 'Create Garden'}
      </button>
      <button type="button" className="btn-secondary w-full" disabled={saving} onClick={onBack}>
        Back
      </button>
    </form>
  );
}
