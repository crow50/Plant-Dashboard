// The Neighbours panel at the top of an Area page (issues #82, #58): clashes first, then pairings, each with
// its reason and how well it is known. A clash can be hidden for this Area; a pairing cannot.
import { useState } from 'react';
import { evidenceText, wordBad, wordGood, type Pair } from './neighbours';

export default function NeighboursPanel({
  pairs,
  hidden,
  onHide,
  onShowHidden,
}: {
  pairs: readonly Pair[];
  /** Keys of the clashes hidden in this Area. */
  hidden: readonly string[];
  onHide: (key: string) => void;
  onShowHidden: () => void;
}) {
  const [open, setOpen] = useState(true);
  const shownPairs = pairs.filter(p => !(p.kind === 'bad' && hidden.includes(p.key)));
  const clashes = shownPairs.filter(p => p.kind === 'bad');
  const pairings = shownPairs.filter(p => p.kind === 'good');
  const hiddenCount = pairs.length - shownPairs.length;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  return (
    <section className="card space-y-3 p-4" aria-label="Neighbours">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-white" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="font-semibold">Neighbours</span>
        <span className="text-sm text-garden-300">
          {plural(clashes.length, 'clash', 'clashes')} · {plural(pairings.length, 'pairing', 'pairings')}
        </span>
      </button>
      {open && (
        <div className="space-y-2">
          {clashes.map(pair => (
            <div key={pair.key} className="space-y-1 rounded-lg border border-red-700 bg-red-900/30 p-3 text-sm text-red-100">
              <p className="font-medium">
                {pair.guides[0].name} ✕ {pair.guides[1].name}
              </p>
              <p>
                {pair.reason}{' '}
                <span className="opacity-80">
                  ({evidenceText(pair.evidence)}; {wordBad(pair.evidence)})
                </span>
              </p>
              <button type="button" className="btn-secondary" onClick={() => onHide(pair.key)}>
                I know, hide this
              </button>
            </div>
          ))}
          {pairings.map(pair => (
            <p key={pair.key} className="rounded-lg bg-emerald-900/30 p-3 text-sm text-emerald-100">
              <span className="font-medium">
                {pair.guides[0].name} ♥ {pair.guides[1].name}
              </span>{' '}
              {wordGood(pair.evidence)}: {pair.reason} <span className="opacity-80">({evidenceText(pair.evidence)})</span>
            </p>
          ))}
          {shownPairs.length === 0 && (
            <p className="text-sm text-garden-300">
              {pairs.length === 0 ? 'Nothing known about the Plants here growing together.' : 'Nothing to flag.'}
            </p>
          )}
          {hiddenCount > 0 && (
            <button type="button" className="inline-flex min-h-11 items-center text-sm text-garden-300 underline" onClick={onShowHidden}>
              Show {hiddenCount} hidden
            </button>
          )}
        </div>
      )}
    </section>
  );
}
