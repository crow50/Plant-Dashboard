// The three ways the owner changes a Supply's stock by hand. None writes a Log Entry.
import { useState } from 'react';
import type { Supply } from '../db/records';
import { useGardenStore } from '../db/react';
import DensityField from './DensityField';
import Failure from './Failure';
import { amountOf } from './labels';
import { inNewUnit, restocked, type UnitChange } from './stock';
import UnitSelect from './UnitSelect';
import { convert, needsDensity, unitGroup, type Unit } from './units';
import { useSave } from './useSave';

interface PanelProps {
  supply: Supply;
  onDone: () => void;
}

export function RestockPanel({ supply, onDone }: PanelProps) {
  const store = useGardenStore();
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<Unit>(supply.unit);
  const [boughtOn, setBoughtOn] = useState('');
  const { save, saving, failure } = useSave();

  const added = Number(amount);
  const after = added > 0 ? restocked(supply, added, unit) : null;
  const converted =
    unit === supply.unit
      ? ''
      : `${amountOf(added, unit)} ≈ ${amountOf(convert(added, unit, supply.unit) ?? 0, supply.unit)}. `;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void save(async () => {
      await store.restockSupply(supply.id, { amount: added, unit, boughtOn });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="restock-amount">
            Amount to add
          </label>
          <input
            id="restock-amount"
            className="input"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            required
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="restock-unit">
            Unit of the amount
          </label>
          <UnitSelect id="restock-unit" only={unitGroup(supply.unit)} value={unit} onChange={setUnit} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="restock-date">
          Bought on
        </label>
        <input
          id="restock-date"
          className="input"
          type="date"
          value={boughtOn}
          onChange={e => setBoughtOn(e.target.value)}
        />
      </div>
      {after !== null && (
        <p role="status" className="text-sm text-garden-200">
          {`${converted}${amountOf(after, supply.unit)} after.`}
        </p>
      )}
      <Failure message={failure} />
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        Add
      </button>
    </form>
  );
}

export function StocktakePanel({ supply, onDone }: PanelProps) {
  const store = useGardenStore();
  const [quantity, setQuantity] = useState('');
  const { save, saving, failure } = useSave();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void save(async () => {
      await store.stocktakeSupply(supply.id, Number(quantity));
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div>
        <label className="label" htmlFor="stocktake-quantity">
          How much is there now ({supply.unit})
        </label>
        <input
          id="stocktake-quantity"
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
      <Failure message={failure} />
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        Save count
      </button>
    </form>
  );
}

const HOW: [UnitChange['how'], string][] = [
  ['convert', 'Convert'],
  ['wrong-unit', 'I picked the wrong unit'],
];

export function UnitChangePanel({ supply, onDone }: PanelProps) {
  const store = useGardenStore();
  const [unit, setUnit] = useState<Unit>(supply.unit);
  const [how, setHow] = useState<UnitChange['how']>();
  const [density, setDensity] = useState<number>();
  const { save, saving, failure } = useSave();

  const crossesCount = unitGroup(unit) !== unitGroup(supply.unit) && !needsDensity(supply.unit, unit);
  const chosen = how === 'convert' && crossesCount ? undefined : how;
  const asksDensity =
    chosen === 'convert' && needsDensity(supply.unit, unit) && supply.density === undefined;
  const change: UnitChange | null =
    unit === supply.unit || !chosen
      ? null
      : { unit, how: chosen, ...(asksDensity && density !== undefined && density > 0 && { density }) };
  const next = change && inNewUnit(supply, change);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!change) return;
    void save(async () => {
      await store.changeSupplyUnit(supply.id, change);
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div>
        <label className="label" htmlFor="change-unit">
          New unit
        </label>
        <UnitSelect id="change-unit" value={unit} onChange={setUnit} />
      </div>
      {unit !== supply.unit && (
        <fieldset className="space-y-2">
          <legend className="label">What should happen to the numbers?</legend>
          {HOW.map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-garden-100">
              <input
                type="radio"
                name="how"
                checked={chosen === value}
                disabled={value === 'convert' && crossesCount}
                onChange={() => setHow(value)}
              />
              {label}
            </label>
          ))}
          {crossesCount && (
            <p className="text-xs text-garden-300">A count cannot be converted.</p>
          )}
        </fieldset>
      )}
      {asksDensity && (
        <DensityField
          initial={density}
          onChange={setDensity}
          hint="Converting between weight and volume needs to know what it weighs."
        />
      )}
      {next && (
        <p role="status" className="text-sm text-garden-200">
          Stock becomes {amountOf(next.quantity, unit)}
          {next.lowStockThreshold !== undefined &&
            `, low-stock level ${amountOf(next.lowStockThreshold, unit)}`}
          .
        </p>
      )}
      <Failure message={failure} />
      <button type="submit" className="btn-primary w-full" disabled={saving || !next}>
        Change stock unit
      </button>
    </form>
  );
}
