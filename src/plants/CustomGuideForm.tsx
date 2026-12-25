import { useState } from 'react';
import { FEEDER_CLASSES, LAYERS, LIFECYCLES, TASK_KINDS, USES } from '../guides/constants';
import type { GuideContent } from '../guides/schema';
import type { TaskKind } from '../db/records';
import Failure from '../supplies/Failure';
import { useSave } from '../supplies/useSave';
import { KIND_LABELS, words } from './guides';

type Sun = NonNullable<GuideContent['sun']>;
type AfterHarvest = 'regrows' | 'continues' | 'ends-plant';
const SUNS: Sun[] = ['full-sun', 'partial-shade', 'full-shade'];
const AFTER: [AfterHarvest, string][] = [
  ['continues', 'The plant keeps producing'],
  ['regrows', 'The part grows back'],
  ['ends-plant', 'Harvesting ends the plant'],
];

/** The owner's own Plant Guide (issue #158). Fields it has no box for are kept as they were, so a copy of a built-in guide loses nothing. */
export default function CustomGuideForm({
  title,
  submitLabel,
  initial,
  note,
  quick = false,
  onSave,
  onCancel,
}: {
  title: string;
  submitLabel: string;
  initial?: GuideContent;
  note?: string;
  /** Name and Lifecycle first; the rest waits behind "More about this plant". */
  quick?: boolean;
  onSave: (content: GuideContent) => Promise<unknown>;
  onCancel: () => void;
}) {
  const { save, saving, failure, fail } = useSave();
  const [more, setMore] = useState(!quick);
  const [name, setName] = useState(initial?.name ?? '');
  const [lifecycle, setLifecycle] = useState<GuideContent['lifecycle'] | ''>(initial?.lifecycle ?? '');
  const [layer, setLayer] = useState(initial?.layer ?? '');
  const [uses, setUses] = useState<string[]>(initial?.uses ?? []);
  const [sun, setSun] = useState(initial?.sun ?? '');
  const [spacing, setSpacing] = useState(initial?.spacing?.toString() ?? '');
  const [minTempF, setMinTempF] = useState(initial?.minTempF?.toString() ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [careNotes, setCareNotes] = useState(initial?.careNotes ?? '');
  const [advisory, setAdvisory] = useState(initial?.advisory ?? '');
  const [feeder, setFeeder] = useState(initial?.feederClass ?? '');
  const [days, setDays] = useState<Record<TaskKind, string>>(
    () => Object.fromEntries(TASK_KINDS.map(k => [k, initial?.tasks?.[k]?.everyDays.toString() ?? ''])) as Record<TaskKind, string>,
  );
  const firstPart = initial?.harvest?.parts[0];
  const [part, setPart] = useState(firstPart?.part ?? '');
  const [after, setAfter] = useState<AfterHarvest>(firstPart?.afterHarvest ?? 'continues');

  function build(): GuideContent {
    if (!name.trim()) throw new Error('Give the guide a name');
    if (!lifecycle) throw new Error('Choose annual, biennial or perennial');
    const number = (typed: string, what: string) => {
      const value = Number(typed);
      if (!Number.isFinite(value)) throw new Error(`${what} is a number`);
      return value;
    };
    const tasks: NonNullable<GuideContent['tasks']> = {};
    for (const kind of TASK_KINDS) {
      if (days[kind].trim() === '') continue;
      const everyDays = number(days[kind], `Days between ${KIND_LABELS[kind].toLowerCase()} Tasks`);
      if (!Number.isInteger(everyDays) || everyDays < 1) throw new Error('Days between Tasks is a whole number from 1');
      // A seasonal window or Stage rules the form has no box for stay as they were.
      tasks[kind] = { ...initial?.tasks?.[kind], everyDays };
    }
    const harvestParts = initial?.harvest?.parts ?? [];
    const harvest =
      part.trim() === ''
        ? undefined
        : {
            ...initial?.harvest,
            parts: [
              {
                when: 'Whenever it is ready.',
                how: 'As you see fit.',
                ...firstPart,
                part: part.trim(),
                afterHarvest: after,
              },
              ...harvestParts.slice(1),
            ],
          };
    // The form sets these; fields it has no box for come through from `initial`.
    const { layer: _l, uses: _u, sun: _s, spacing: _sp, minTempF: _m, description: _d, careNotes: _c, advisory: _a, feederClass: _f, tasks: _t, harvest: _h, ...kept } = initial ?? ({} as GuideContent);
    return {
      ...kept,
      name: name.trim(),
      lifecycle,
      ...(layer && { layer: layer as GuideContent['layer'] }),
      ...(uses.length > 0 && { uses: uses as GuideContent['uses'] }),
      ...(sun && { sun: sun as Sun }),
      ...(spacing.trim() && { spacing: number(spacing, 'Spacing') }),
      ...(minTempF.trim() && { minTempF: number(minTempF, 'The lowest temperature') }),
      ...(description.trim() && { description: description.trim() }),
      ...(careNotes.trim() && { careNotes: careNotes.trim() }),
      ...(advisory.trim() && { advisory: advisory.trim() }),
      ...(feeder && { feederClass: feeder as GuideContent['feederClass'] }),
      tasks,
      ...(harvest && { harvest }),
    };
  }

  return (
    <form
      className="space-y-4"
      onSubmit={event => {
        event.preventDefault();
        let content: GuideContent;
        try {
          content = build();
        } catch (error) {
          fail((error as Error).message);
          return;
        }
        void save(() => onSave(content));
      }}
    >
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      {note && <p className="card-sm p-3 text-sm text-garden-100">{note}</p>}
      <div>
        <label htmlFor="guide-name" className="label">
          Name
        </label>
        <input id="guide-name" className="input" value={name} onChange={e => setName(e.target.value)} />
      </div>
      <div>
        <label htmlFor="guide-lifecycle" className="label">
          Lifecycle
        </label>
        <select id="guide-lifecycle" className="select" value={lifecycle} onChange={e => setLifecycle(e.target.value as typeof lifecycle)}>
          <option value="" disabled>
            Choose one
          </option>
          {LIFECYCLES.map(l => (
            <option key={l} value={l}>
              {words(l)}
            </option>
          ))}
        </select>
      </div>
      {!more && (
        <button type="button" className="btn-secondary w-full" onClick={() => setMore(true)}>
          More about this plant (optional)
        </button>
      )}
      <div hidden={!more} className="space-y-4">
      <div>
        <label htmlFor="guide-layer" className="label">
          Layer
        </label>
        <select id="guide-layer" className="select" value={layer} onChange={e => setLayer(e.target.value as typeof layer)}>
          <option value="">Not set</option>
          {LAYERS.map(l => (
            <option key={l} value={l}>
              {words(l)}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="label">Uses</legend>
        <div className="flex flex-wrap gap-2">
          {USES.map(use => (
            <label key={use} className="flex items-center gap-1 text-sm text-garden-100">
              <input
                type="checkbox"
                checked={uses.includes(use)}
                onChange={e => setUses(e.target.checked ? [...uses, use] : uses.filter(u => u !== use))}
              />
              {words(use)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="guide-sun" className="label">
          Sun
        </label>
        <select id="guide-sun" className="select" value={sun} onChange={e => setSun(e.target.value as typeof sun)}>
          <option value="">Not set</option>
          {SUNS.map(s => (
            <option key={s} value={s}>
              {words(s)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <label htmlFor="guide-spacing" className="label">
            Spacing (inches)
          </label>
          <input id="guide-spacing" className="input" inputMode="decimal" value={spacing} onChange={e => setSpacing(e.target.value)} />
        </div>
        <div className="flex-1">
          <label htmlFor="guide-mintemp" className="label">
            Lowest safe temperature (°F)
          </label>
          <input id="guide-mintemp" className="input" inputMode="decimal" value={minTempF} onChange={e => setMinTempF(e.target.value)} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-garden-300">The lowest temperature sets cold alerts. Leave it empty for none.</p>

      <fieldset className="space-y-2">
        <legend className="label">Care schedule: days between Tasks (leave empty for none)</legend>
        {TASK_KINDS.map(kind => (
          <div key={kind} className="flex items-center gap-3">
            <label htmlFor={`days-${kind}`} className="w-40 text-sm text-garden-100">
              {KIND_LABELS[kind]} every
            </label>
            <input
              id={`days-${kind}`}
              aria-label={`Days between ${KIND_LABELS[kind].toLowerCase()} Tasks`}
              className="input w-24"
              inputMode="numeric"
              value={days[kind]}
              onChange={e => setDays({ ...days, [kind]: e.target.value })}
            />
            <span className="text-sm text-garden-300">days</span>
          </div>
        ))}
      </fieldset>
      <div>
        <label htmlFor="guide-feeder" className="label">
          Feeder class
        </label>
        <select id="guide-feeder" className="select" value={feeder} onChange={e => setFeeder(e.target.value as typeof feeder)}>
          <option value="">Not set</option>
          {FEEDER_CLASSES.map(f => (
            <option key={f} value={f}>
              {words(f)}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="space-y-2">
        <legend className="label">Harvest (optional)</legend>
        <input
          aria-label="Part you harvest"
          className="input"
          placeholder="Part you harvest, such as fruit or leaves"
          value={part}
          onChange={e => setPart(e.target.value)}
        />
        {part.trim() && (
          <select aria-label="After a harvest" className="select" value={after} onChange={e => setAfter(e.target.value as AfterHarvest)}>
            {AFTER.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
        {(initial?.harvest?.parts.length ?? 0) > 1 && (
          <p className="text-xs text-garden-300">The guide's other harvest parts are kept as they are.</p>
        )}
      </fieldset>
      <div>
        <label htmlFor="guide-description" className="label">
          Description
        </label>
        <textarea id="guide-description" className="input" rows={3} value={description} onChange={e => setDescription(e.target.value)} />
      </div>
      <div>
        <label htmlFor="guide-care" className="label">
          Care notes
        </label>
        <textarea id="guide-care" className="input" rows={3} value={careNotes} onChange={e => setCareNotes(e.target.value)} />
      </div>
      <div>
        <label htmlFor="guide-advisory" className="label">
          Before you add it (optional)
        </label>
        <textarea id="guide-advisory" className="input" rows={2} value={advisory} onChange={e => setAdvisory(e.target.value)} />
      </div>
      </div>
      <Failure message={failure} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {submitLabel}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
