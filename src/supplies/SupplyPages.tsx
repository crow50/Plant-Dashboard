import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGardenStore, useRecords } from '../db/react';
import type { Supply } from '../db/records';
import Failure from './Failure';
import { amountOf, densityText, stockOf } from './labels';
import { CATEGORIES } from './stock';
import { RestockPanel, StocktakePanel, UnitChangePanel } from './StockActions';
import StockBadge from './StockBadge';
import SupplyForm from './SupplyForm';
import { formatNpk } from './units';
import { useSave } from './useSave';
import { NotFoundRedirect } from '../components/NotFoundNotice';
import { quietNotFound } from '../components/notFound';
import { BackLink } from '../components/BackLink';

/** The Supply named in the address, missing when the id matches none. */
function useSupplyInAddress() {
  const supplies = useRecords('supply');
  const { supplyId } = useParams();
  return supplies.find(s => s.id === supplyId);
}

export function NewSupplyPage() {
  const store = useGardenStore();
  const navigate = useNavigate();

  return (
    <SupplyForm
      title="New Supply"
      submitLabel="Add to Shed"
      onSave={async input => {
        const supply = await store.createSupply(input);
        navigate(`/shed/${supply.id}`, { replace: true });
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

export function EditSupplyPage() {
  const store = useGardenStore();
  const navigate = useNavigate();
  const supply = useSupplyInAddress();
  if (!supply) return <NotFoundRedirect to="/shed" what="Supply" />;

  return (
    <SupplyForm
      title="Edit Supply"
      submitLabel="Save"
      initial={supply}
      onSave={async input => {
        await store.updateSupply(supply.id, input);
        navigate(`/shed/${supply.id}`, { replace: true });
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

const PANELS = [
  ['restock', 'Restock', RestockPanel],
  ['stocktake', 'Stocktake', StocktakePanel],
  ['unit', 'Change unit', UnitChangePanel],
] as const;

const day = (date: string) => format(parseISO(date), 'PP');

export function SupplyPage() {
  const supply = useSupplyInAddress();
  if (!supply) return <NotFoundRedirect to="/shed" what="Supply" />;
  // Keyed so an open panel never carries over to another Supply.
  return <SupplyDetail key={supply.id} supply={supply} />;
}

function SupplyDetail({ supply }: { supply: Supply }) {
  const [open, setOpen] = useState<(typeof PANELS)[number][0] | 'delete'>();
  const toggle = (panel: typeof open) => setOpen(current => (current === panel ? undefined : panel));
  const Panel = PANELS.find(([panel]) => panel === open)?.[2];

  // A row with nothing to say is left out.
  const details: [term: string, value: string | number | false | undefined][] = [
    ['N-P-K', supply.npk && formatNpk(supply.npk)],
    ['Density', supply.density && densityText(supply.density)],
    [
      'Low-stock level',
      supply.lowStockThreshold !== undefined && amountOf(supply.lowStockThreshold, supply.unit),
    ],
    ['Bought on', supply.purchaseDate && day(supply.purchaseDate)],
    ['Expires on', supply.expiryDate && day(supply.expiryDate)],
  ];

  return (
    <div className="space-y-4">
      <BackLink to="/shed">Shed</BackLink>
      <section className="card space-y-3 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white">{supply.name}</h1>
            <p className="text-garden-200">{CATEGORIES[supply.category].label}</p>
          </div>
          <Link to={`/shed/${supply.id}/edit`} className="btn-secondary">
            Edit
          </Link>
        </div>
        <p className="flex items-center gap-3">
          <span data-testid="stock" className="text-3xl font-semibold text-white">
            {stockOf(supply)}
          </span>
          <StockBadge supply={supply} />
        </p>
        {details.some(([, value]) => value) && (
          <dl className="grid grid-cols-2 gap-2 text-sm text-garden-200">
            {details.map(
              ([term, value]) =>
                value && (
                  <div key={term} className="contents">
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
        )}
      </section>
      <div className="grid grid-cols-2 gap-2">
        {PANELS.map(([panel, label]) => (
          <button
            key={panel}
            type="button"
            className="btn-secondary"
            aria-expanded={open === panel}
            onClick={() => toggle(panel)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={open === 'delete'}
          onClick={() => toggle('delete')}
        >
          Delete
        </button>
      </div>
      {Panel && <Panel supply={supply} onDone={() => setOpen(undefined)} />}
      {open === 'delete' && <DeletePanel supply={supply} />}
    </div>
  );
}

function DeletePanel({ supply }: { supply: Supply }) {
  const store = useGardenStore();
  const { save, saving, failure } = useSave();

  return (
    <div className="card space-y-3 p-4">
      <p className="text-garden-100">This takes it out of the Shed for good.</p>
      <Failure message={failure} />
      <button
        type="button"
        className="btn-danger w-full"
        disabled={saving}
        // The page leaves for the Shed by itself once the Supply is gone.
        onClick={() =>
          void save(() => {
            quietNotFound();
            return store.deleteSupply(supply.id);
          })
        }
      >
        Yes, delete {supply.name}
      </button>
    </div>
  );
}
