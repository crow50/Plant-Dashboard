// The Shed tab: every Supply by category, with what has run out or is low.
import { Link } from 'react-router-dom';
import NotFoundNotice from '../components/NotFoundNotice';
import { useRecords } from '../db/react';
import { SUPPLY_CATEGORIES } from '../db/records';
import { stockOf } from '../supplies/labels';
import { CATEGORIES } from '../supplies/stock';
import StockBadge from '../supplies/StockBadge';
import { formatNpk } from '../supplies/units';

export default function Shed() {
  const supplies = useRecords('supply');
  const groups = SUPPLY_CATEGORIES.map(category => ({
    category,
    items: supplies
      .filter(supply => supply.category === category)
      .sort((a, b) => a.name.localeCompare(b.name)),
  })).filter(group => group.items.length > 0);

  return (
    <div className="space-y-4">
      <NotFoundNotice />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Shed</h1>
        <Link to="/shed/new" className="btn-primary">
          Add Supply
        </Link>
      </div>
      {supplies.length === 0 && (
        <p className="text-sm text-garden-300">
          Your fertilizer, soil, amendments and tools, and how much of each you have left.
        </p>
      )}
      {groups.map(({ category, items }) => (
        <section key={category} className="space-y-2">
          <h2 className="text-lg font-semibold text-white">{CATEGORIES[category].label}</h2>
          {items.map(supply => (
            <Link
              key={supply.id}
              to={`/shed/${supply.id}`}
              className="card-sm flex items-center justify-between gap-3 p-3 text-white"
            >
              <span>
                <span className="block font-medium">{supply.name}</span>
                {supply.npk && (
                  <span className="text-sm text-garden-300">N-P-K {formatNpk(supply.npk)}</span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <StockBadge supply={supply} />
                {stockOf(supply)}
              </span>
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
