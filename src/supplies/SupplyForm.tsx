import { useState } from 'react';
import type { NewSupply } from '../db/planners';
import { SUPPLY_CATEGORIES, type Supply, type SupplyCategory } from '../db/records';
import DensityField from './DensityField';
import Failure from './Failure';
import { CATEGORIES } from './stock';
import UnitSelect from './UnitSelect';
import { formatNpk, parseNpk, unitGroup, type Unit } from './units';
import { useSave } from './useSave';

interface SupplyFormProps {
  title: string;
  submitLabel: string;
  /** Set when editing: the stock and its unit then have their own actions. */
  initial?: Supply;
  onSave: (input: NewSupply) => Promise<unknown>;
  onCancel: () => void;
}

export default function SupplyForm({
  title,
  submitLabel,
  initial,
  onSave,
  onCancel,
}: SupplyFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<SupplyCategory>(initial?.category ?? 'fertilizer');
  const [quantity, setQuantity] = useState('');
  // Follows the category until the owner picks one.
  const [chosenUnit, setChosenUnit] = useState<Unit | undefined>(initial?.unit);
  const unit = chosenUnit ?? CATEGORIES[category].unit;
  const [npk, setNpk] = useState(initial?.npk ? formatNpk(initial.npk) : '');
  const [density, setDensity] = useState(initial?.density);
  const [threshold, setThreshold] = useState(initial?.lowStockThreshold?.toString() ?? '');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate ?? '');
  const [expiryDate, setExpiryDate] = useState(initial?.expiryDate ?? '');
  const { save, saving, failure, fail } = useSave();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const labelled = CATEGORIES[category].hasNpk && npk.trim() !== '';
    const parsed = labelled ? parseNpk(npk) : null;
    if (labelled && !parsed) return fail('Write N-P-K the way the label does, like 10-10-10.');
    void save(() =>
      onSave({
        name,
        category,
        unit,
        quantity: Number(quantity),
        ...(parsed && { npk: parsed }),
        // A count has no density field, so it keeps only what it already had.
        density: unitGroup(unit) === 'count' ? initial?.density : density,
        ...(threshold !== '' && { lowStockThreshold: Number(threshold) }),
        purchaseDate,
        expiryDate,
      }),
    );
  }

  return (
    <form onSubmit={submit} className="card w-full space-y-4 p-6">
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      <div>
        <label className="label" htmlFor="supply-name">
          Name
        </label>
        <input
          id="supply-name"
          className="input"
          required
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="supply-category">
          Category
        </label>
        <select
          id="supply-category"
          className="select"
          value={category}
          onChange={e => setCategory(e.target.value as SupplyCategory)}
        >
          {SUPPLY_CATEGORIES.map(c => (
            <option key={c} value={c}>
              {CATEGORIES[c].label}
            </option>
          ))}
        </select>
      </div>
      {!initial && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="supply-quantity">
              Quantity
            </label>
            <input
              id="supply-quantity"
              className="input"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              required
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="supply-unit">
              Unit
            </label>
            <UnitSelect id="supply-unit" value={unit} onChange={setChosenUnit} />
          </div>
        </div>
      )}
      {CATEGORIES[category].hasNpk && (
        <div>
          <label className="label" htmlFor="supply-npk">
            N-P-K
          </label>
          <input
            id="supply-npk"
            className="input"
            placeholder="10-10-10"
            value={npk}
            onChange={e => setNpk(e.target.value)}
          />
          <p className="mt-1 text-xs text-garden-300">
            Optional. The three numbers on the label, percent by weight.
          </p>
        </div>
      )}
      {unitGroup(unit) !== 'count' && (
        <DensityField
          // What was typed, so hiding and showing the field never leaves a value unseen.
          initial={density}
          onChange={setDensity}
          hint="Optional. Lets you measure this by weight and by volume."
        />
      )}
      <div>
        <label className="label" htmlFor="supply-threshold">
          Low-stock level ({unit})
        </label>
        <input
          id="supply-threshold"
          className="input"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={threshold}
          onChange={e => setThreshold(e.target.value)}
        />
        <p className="mt-1 text-xs text-garden-300">
          Optional. The Shed marks it low at this much or less.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="supply-bought">
          Bought on
        </label>
        <input
          id="supply-bought"
          className="input"
          type="date"
          value={purchaseDate}
          onChange={e => setPurchaseDate(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="supply-expiry">
          Expires on
        </label>
        <input
          id="supply-expiry"
          className="input"
          type="date"
          value={expiryDate}
          onChange={e => setExpiryDate(e.target.value)}
        />
      </div>
      <Failure message={failure} />
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {failure ? 'Retry' : submitLabel}
      </button>
      <button type="button" className="btn-secondary w-full" onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}
