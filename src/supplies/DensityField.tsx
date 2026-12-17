import { useState } from 'react';
import UnitSelect from './UnitSelect';
import { convert, densityFrom, formatAmount, type Unit } from './units';

interface DensityFieldProps {
  initial?: number;
  /** Called only when the owner types, so an untouched density never drifts through rounding. */
  onChange: (density: number | undefined) => void;
  hint: string;
}

/** A density, asked the way a kitchen would say it: "1 cup weighs 120 g". */
export default function DensityField({ initial, onChange, hint }: DensityFieldProps) {
  const [volume, setVolume] = useState<Unit>('cup');
  const [weight, setWeight] = useState(
    initial === undefined ? '' : formatAmount(convert(1, 'cup', 'g', initial)!),
  );
  const [mass, setMass] = useState<Unit>('g');

  function change(next: { volume?: Unit; weight?: string; mass?: Unit }) {
    const typed = { volume, weight, mass, ...next };
    setVolume(typed.volume);
    setWeight(typed.weight);
    setMass(typed.mass);
    onChange(
      typed.weight === ''
        ? undefined
        : densityFrom(typed.volume, Number(typed.weight), typed.mass),
    );
  }

  return (
    <fieldset>
      <legend className="label">Density</legend>
      {/* Two lines: one is too narrow on a phone to show the units. */}
      <div className="space-y-2 text-garden-100">
        <div className="flex items-center gap-2">
          <span>1</span>
          <div className="w-28">
            <UnitSelect
              label="Volume unit"
              only="volume"
              value={volume}
              onChange={volume => change({ volume })}
            />
          </div>
          <span>weighs</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            aria-label="Weight"
            className="input"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={weight}
            onChange={e => change({ weight: e.target.value })}
          />
          <UnitSelect
            label="Weight unit"
            only="mass"
            value={mass}
            onChange={mass => change({ mass })}
          />
        </div>
      </div>
      <p className="mt-1 text-xs text-garden-300">{hint}</p>
    </fieldset>
  );
}
