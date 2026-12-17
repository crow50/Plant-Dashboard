import type { Supply } from '../db/records';
import { isLow, needsRestock } from './stock';

/** Out shows wherever the Supply does; low is the Shed's own alert. */
export default function StockBadge({ supply }: { supply: Supply }) {
  if (needsRestock(supply)) return <span className="badge bg-red-700 text-white">restock</span>;
  if (isLow(supply)) return <span className="badge bg-orange-800 text-orange-100">low</span>;
  return null;
}
