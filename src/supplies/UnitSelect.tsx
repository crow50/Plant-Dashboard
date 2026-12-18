import type { Unit, UnitGroup } from './units';

/** US units first: the app is set up for US Gardens only. */
const GROUPS: { group: UnitGroup; label: string; units: Unit[] }[] = [
  { group: 'mass', label: 'Weight', units: ['lb', 'oz', 'g', 'kg'] },
  { group: 'volume', label: 'Volume', units: ['gal', 'qt', 'cup', 'fl oz', 'tbsp', 'tsp', 'L', 'mL'] },
  { group: 'count', label: 'Count', units: ['each'] },
];

interface UnitSelectProps {
  id?: string;
  label?: string;
  value: Unit;
  onChange: (unit: Unit) => void;
  /** Offer only the units of one group. */
  only?: UnitGroup;
}

export default function UnitSelect({ id, label, value, onChange, only }: UnitSelectProps) {
  const groups = GROUPS.filter(({ group }) => !only || group === only);
  return (
    <select
      id={id}
      aria-label={label}
      className="select"
      value={value}
      onChange={e => onChange(e.target.value as Unit)}
    >
      {groups.map(({ group, label, units }) => (
        <optgroup key={group} label={label}>
          {units.map(unit => (
            <option key={unit} value={unit}>
              {unit}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
