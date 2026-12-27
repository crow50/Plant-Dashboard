// Every built-in Plant Guide, to read without making a Plant and to see what is left to sign off (issue #221).
import { useLayoutEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { searchGuides, SECTION_LABELS, SECTIONS, signOff, words } from './guides';

const FILTERS = [
  ['', 'All'],
  ['none', 'Not started'],
  ['part', 'Partly signed off'],
  ['all', 'Signed off'],
] as const;

// Where the list was when a guide was opened from it, so coming back does not start at the top of 129 rows.
let left: { search: string; y: number } | undefined;

export default function GuidesPage() {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const query = params.get('q') ?? '';
  const show = FILTERS.find(([key]) => key === params.get('show'))?.[0] ?? '';

  useLayoutEffect(() => {
    document.documentElement.scrollTop = left?.search === search ? left.y : 0;
    left = undefined;
    // Once, on arriving: typing and filtering must not move the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name: 'q' | 'show', value: string) =>
    setParams(
      now => {
        if (value) now.set(name, value);
        else now.delete(name);
        return now;
      },
      { replace: true },
    );

  const matching = searchGuides(query);
  const found = show ? matching.filter(g => signOff(g) === show) : matching;

  return (
    <div className="space-y-4">
      <BackLink to="/garden">Garden</BackLink>
      <h1 className="text-2xl font-semibold text-white">Plant Guides</h1>
      <div>
        <label htmlFor="guides-search" className="label">
          Search by name, use or layer
        </label>
        <input
          id="guides-search"
          type="search"
          className="input"
          value={query}
          onChange={e => set('q', e.target.value)}
          placeholder="Blueberry, herb, fungus…"
        />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sign-off">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={show === key ? 'btn-primary' : 'btn-secondary'}
            aria-pressed={show === key}
            onClick={() => set('show', key)}
          >
            {label} ({key ? matching.filter(g => signOff(g) === key).length : matching.length})
          </button>
        ))}
      </div>
      {found.length === 0 && <p className="text-sm text-garden-300">No guide matches that.</p>}
      <ul className="space-y-2" aria-label="Plant Guides">
        {found.map(g => (
          <li key={g.id}>
            <Link
              to={`/guides/${g.id}`}
              state={{ list: search }}
              onClick={() => (left = { search, y: document.documentElement.scrollTop })}
              className="card-sm block p-3 text-white"
            >
              <span className="block font-medium">{g.name}</span>
              <span className="block text-sm text-garden-300">{[words(g.layer), ...g.uses.map(words)].join(' · ')}</span>
              <span className="mt-1 flex flex-wrap gap-1">
                {SECTIONS.map(section => (
                  <span
                    key={section}
                    className={`badge ${g.reviews[section] ? 'bg-garden-550 text-white' : 'border border-garden-600 text-garden-200'}`}
                  >
                    {SECTION_LABELS[section]}: {g.reviews[section] ? 'signed off' : 'not yet'}
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
