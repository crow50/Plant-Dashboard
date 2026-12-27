// One Plant Guide read on its own (issue #221): everything in the file, grouped by the section a reviewer signs.
import { ChevronDown } from 'lucide-react';
import { Fragment, useLayoutEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { issues } from 'virtual:plant-guides';
import { BackLink } from '../components/BackLink';
import { STAGES } from '../guides/constants';
import Toxicity from '../guides/Toxicity';
import type { BuiltInGuide } from '../guides/schema';
import type { Recurrence, TaskKind } from '../db/records';
import { CustomGuidePage } from './CustomGuidePages';
import { Flag, FlagButton, FlagPanel, OtherFlags } from './SourceCheck';
import { checksFor, flagCount, isFlagged, wasCompared, type Shown } from './sourceChecks';
import {
  everyText,
  factRows,
  guideById,
  KIND_LABELS,
  plantingText,
  SECTION_LABELS,
  seasonText,
  STAGE_LABELS,
  stampText,
  words,
  type Section,
} from './guides';

const FILES = 'https://github.com/crow50/Plant-Dashboard/blob/main/src/data/guides';

/** A built-in guide by its slug; anything else is one of the owner's own. */
export default function GuidePage() {
  const { guideId = '' } = useParams();
  const guide = guideById(guideId);
  return guide ? <BuiltInGuidePage key={guide.id} guide={guide} /> : <CustomGuidePage />;
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1 text-sm text-garden-200">
      <h3 className="font-semibold text-white">{title}</h3>
      {children}
    </section>
  );
}

/** A section that opens and closes. A native <details>: a thumb or a keyboard works it, and it needs no script. */
function Fold({ title, open, note, children }: { title: string; open?: boolean; note?: string; children: ReactNode }) {
  return (
    <details className="card group" open={open}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <span className="flex items-center gap-2 text-sm text-garden-300">
          {note}
          <ChevronDown size={20} aria-hidden className="transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="space-y-3 px-4 pb-4">{children}</div>
    </details>
  );
}

/** Where a section is signed off: one line, at its end. */
function ReviewLine({ guide, section }: { guide: BuiltInGuide; section: Section }) {
  const flags = flagCount(guide.id, section);
  const review = guide.reviews[section];
  return (
    <p className={`text-sm ${review ? 'text-garden-200' : 'text-amber-200'}`}>
      {SECTION_LABELS[section]}: {stampText(guide, section)}
      {review && `, at revision ${review.revision}`}.
      {flags > 0 && ` ${flags} source ${flags === 1 ? 'flag' : 'flags'} to look at; a flag does not stop you signing off.`}
      {section !== 'companions' && !wasCompared(guide.id) && ' No source claims are recorded for this guide yet.'}
    </p>
  );
}

const reviewedNote = (guide: BuiltInGuide, section: Section) => (guide.reviews[section] ? 'Reviewed' : undefined);

function BuiltInGuidePage({ guide }: { guide: BuiltInGuide }) {
  const list = (useLocation().state as { list?: string } | null)?.list ?? '';

  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
  }, []);

  return (
    <div className="space-y-4">
      <BackLink to={`/guides${list}`}>Plant Guides</BackLink>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-white">{guide.name}</h1>
        <p className="text-sm text-garden-300">{guide.uses.map(words).join(' · ')}</p>
        <Link to={`/plants/new?guide=${guide.id}`} className="btn-secondary">
          Add a Plant
        </Link>
      </header>
      <Facts guide={guide} />
      <Feeding guide={guide} />
      <Companions guide={guide} />
      <section aria-label="Sources">
        <Fold title="Sources">
          <ul className="space-y-2 text-sm text-garden-200">
            {guide.sources.map((source, i) => (
              <li key={i}>
                {source.url ? (
                  <a href={source.url} className="inline-flex min-h-11 items-center underline" target="_blank" rel="noopener noreferrer">
                    {source.name}
                  </a>
                ) : (
                  <span className="block">{source.name}</span>
                )}
                <span className="block text-garden-300">
                  {source.accessed ? `Read ${source.accessed}` : 'No date read'}
                  {source.note && `. ${source.note}`}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-garden-300">
            Revision {guide.revision}, {guide.revisedOn}.
          </p>
          <a href={`${FILES}/${guide.id}.yaml`} className="inline-flex min-h-11 items-center text-sm text-garden-200 underline" target="_blank" rel="noopener noreferrer">
            Guide file: {guide.id}.yaml
          </a>
        </Fold>
      </section>
    </div>
  );
}

/** The short facts, as a grid. One that the guide does not have is left out, unless a source flags it. */
function KeyFacts({ guide }: { guide: BuiltInGuide }) {
  const [open, setOpen] = useState<string | undefined>();
  const water = guide.tasks.water;
  const facts = Object.fromEntries(factRows(guide));
  const tiles: { term: string; value?: string; slot?: string }[] = [
    { term: 'Hardiness Zones', value: guide.zones && `${guide.zones.min} to ${guide.zones.max}`, slot: 'zones' },
    { term: 'Sun', value: guide.sun && words(guide.sun), slot: 'sun' },
    { term: 'Water', value: water && everyText(water.everyDays), slot: 'water' },
    { term: 'Spacing', value: facts.Spacing, slot: 'spacing' },
    { term: 'Soil pH', value: guide.soilPh && `${guide.soilPh.min} to ${guide.soilPh.max}`, slot: 'soilPh' },
    { term: 'Lifecycle', value: words(guide.lifecycle), slot: 'lifecycle' },
    { term: 'Layer', value: guide.layer && words(guide.layer) },
    { term: 'Lowest temperature', value: guide.minTempF !== undefined ? `${guide.minTempF}°F` : undefined, slot: 'minTempF' },
    { term: 'Days to maturity', value: guide.daysToMaturity && `${guide.daysToMaturity.min} to ${guide.daysToMaturity.max}`, slot: 'maturity' },
    { term: 'Chill hours', value: guide.chillHours !== undefined ? String(guide.chillHours) : undefined, slot: 'chillHours' },
  ];
  const shown = tiles.filter(t => t.value !== undefined || (t.slot !== undefined && isFlagged(guide.id, t.slot)));
  // A flag opens under its row of two tiles, across the whole width, so it has room and no tile stretches.
  return (
    <dl className="grid grid-cols-2 gap-2 text-sm">
      {shown.map(({ term, value, slot }, i) => {
        const checks = slot ? checksFor(guide.id, slot) : [];
        const rowEnds = i % 2 === 1 || i === shown.length - 1;
        const rowSlots = shown.slice(i - (i % 2), i + 1).map(t => t.slot);
        const opened = rowEnds && open !== undefined && rowSlots.includes(open) ? open : undefined;
        return (
          <Fragment key={term}>
            <div className="card-sm p-3">
              <dt className="text-xs text-garden-300">{term}</dt>
              <dd className="font-medium text-white">
                {value ?? 'Not set'}
                {checks.length > 0 && (
                  <FlagButton
                    checks={checks}
                    open={open === slot}
                    panelId={`flag-${slot}`}
                    onToggle={() => setOpen(now => (now === slot ? undefined : slot))}
                  />
                )}
              </dd>
            </div>
            {opened !== undefined && <FlagPanel id={`flag-${opened}`} checks={checksFor(guide.id, opened)} className="col-span-2" />}
          </Fragment>
        );
      })}
    </dl>
  );
}

function Facts({ guide }: { guide: BuiltInGuide }) {
  const tasks = (Object.entries(guide.tasks) as [TaskKind, Recurrence][]).filter(([kind]) => kind !== 'feed');
  const windows = guide.plantingWindows ?? [];
  const shown: Shown = { neighbours: new Set(), plantings: windows.length };
  return (
    <section aria-label="Facts" className="space-y-3">
      {guide.description && <p className="text-sm text-garden-100">{guide.description}</p>}
      {guide.lifecycleNote && <p className="text-sm text-garden-200">{guide.lifecycleNote}</p>}
      <KeyFacts guide={guide} />
      <Fold title="Care and schedule" open>
        {guide.careNotes && <p className="text-sm text-garden-200">{guide.careNotes}</p>}
        {guide.advisory && (
          <Part title="Good to know">
            <p>{guide.advisory}</p>
          </Part>
        )}
        <Part title="Care schedule">
          <Schedule guideId={guide.id} tasks={tasks} />
        </Part>
      </Fold>
      {(windows.length > 0 || guide.harvest) && (
        <Fold title="Starting and harvest">
          {windows.length > 0 && (
            <Part title="How to start it">
              <ul className="list-disc pl-5">
                {windows.map((window, i) => (
                  <li key={i}>
                    {plantingText(window)} (Zones {window.zones.min} to {window.zones.max})
                    <Flag guideId={guide.id} slot={`planting:${i}`} />
                  </li>
                ))}
              </ul>
            </Part>
          )}
          {guide.harvest && (
            <Part title="Harvest">
              {guide.harvest.parts.map(p => (
                <div key={p.part}>
                  <p className="font-medium text-garden-100">{words(p.part)}</p>
                  <p>When: {p.when}</p>
                  <p>How: {p.how}</p>
                  <p>
                    {p.afterHarvest === 'ends-plant' ? 'Harvesting this ends the plant.' : p.afterHarvest === 'regrows' ? 'It grows back.' : 'The plant keeps producing.'}
                  </p>
                </div>
              ))}
              {guide.harvest.regrowthAdvice && <p>{guide.harvest.regrowthAdvice}</p>}
            </Part>
          )}
        </Fold>
      )}
      {guide.risks && guide.risks.length > 0 && (
        <Fold title="Pests and diseases">
          <ul className="list-disc pl-5 text-sm text-garden-200">
            {guide.risks.map(({ issueId, note }) => (
              <li key={issueId}>
                <span className="font-medium text-garden-100">{issues[issueId]?.name ?? issueId}</span>
                {note && `: ${note}`}
                {issues[issueId] && <span className="block text-garden-300">{issues[issueId].prevention}</span>}
              </li>
            ))}
          </ul>
        </Fold>
      )}
      <Fold title="Toxicity">
        <Toxicity toxicity={guide.toxicity} heading={false} />
        <Flag guideId={guide.id} slot="toxicity" />
      </Fold>
      <OtherFlags guideId={guide.id} section="core" shown={shown} />
      <ReviewLine guide={guide} section="core" />
    </section>
  );
}

function Schedule({ guideId, tasks }: { guideId: string; tasks: [TaskKind, Recurrence][] }) {
  if (tasks.length === 0) return <p>None.</p>;
  return (
    <ul className="list-disc pl-5">
      {tasks.map(([kind, r]) => (
        <li key={kind}>
          {KIND_LABELS[kind]} {everyText(r.everyDays)}
          {seasonText(r.window)}
          {(kind === 'harvest' || kind === 'feed') && <Flag guideId={guideId} slot={kind} />}
          {STAGES.filter(s => r.byStage?.[s] !== undefined && r.byStage[s] !== r.everyDays).map(s => (
            <span key={s} className="block text-garden-300">
              {STAGE_LABELS[s]}: {everyText(r.byStage![s]!)}
            </span>
          ))}
          {r.pausedStages && <span className="block text-garden-300">Not while {r.pausedStages.map(s => STAGE_LABELS[s].toLowerCase()).join(' or ')}.</span>}
        </li>
      ))}
    </ul>
  );
}

// ADR 0002: a feeding amount is not shown until a person has reviewed the feeding section. The guide file has it.
function Feeding({ guide }: { guide: BuiltInGuide }) {
  const reviewed = guide.reviews.feeding !== null;
  const plan = STAGES.flatMap(stage => (guide.feedingPlan?.[stage] ? [[stage, guide.feedingPlan[stage]] as const] : []));
  const feed = guide.tasks.feed;
  const held = !reviewed && (guide.maxRate !== undefined || plan.some(([, step]) => step.amount));
  return (
    <section aria-label="Feeding">
      <Fold title="Feeding" note={reviewedNote(guide, 'feeding')}>
        <p className="text-sm text-garden-200">
          {guide.feederClass ? `${words(guide.feederClass)} feeder.` : 'Feeder class not set.'} Always check your product label.
        </p>
        {feed && (
          <div className="text-sm text-garden-200">
            <Schedule guideId={guide.id} tasks={[['feed', feed]]} />
          </div>
        )}
        {held && <p className="text-sm text-amber-200">The amounts are not shown until this section is reviewed. They are in the guide file.</p>}
        {reviewed && guide.maxRate && (
          <p className="text-sm text-garden-100">
            Most at once, per plant: {guide.maxRate.amount} {guide.maxRate.unit}.
          </p>
        )}
        {plan.map(([stage, step]) => (
          <Part key={stage} title={STAGE_LABELS[stage]}>
            <p>
              {words(step.emphasis)}
              {reviewed &&
                step.amount &&
                `: ${step.amount.min === step.amount.max ? step.amount.min : `${step.amount.min} to ${step.amount.max}`} ${step.amount.unit}`}
            </p>
            {step.note && <p>{step.note}</p>}
          </Part>
        ))}
        <OtherFlags guideId={guide.id} section="feeding" shown={{ neighbours: new Set(), plantings: 0 }} />
        <ReviewLine guide={guide} section="feeding" />
      </Fold>
    </section>
  );
}

/** How well a neighbour is known, in words: weak evidence is flagged, not hidden (issue #82, pass 2). */
const evidenceLabel = (evidence: 'documented' | 'folk' | 'weak') =>
  evidence === 'documented' ? 'documented' : evidence === 'weak' ? 'weak evidence, flagged' : 'folk advice';

function Companions({ guide }: { guide: BuiltInGuide }) {
  const lists = [
    ['Grows well with', guide.companions],
    ['Keep apart from', guide.badNeighbours],
  ] as const;
  const shown: Shown = { neighbours: new Set([...(guide.companions ?? []), ...(guide.badNeighbours ?? [])].map(n => n.guideId)), plantings: 0 };
  return (
    <section aria-label="Companions">
      <Fold title="Companions" note={reviewedNote(guide, 'companions')}>
        {lists.map(([title, neighbours]) => (
          <Part key={title} title={title}>
            {!neighbours?.length && <p>None listed.</p>}
            <ul className="list-disc pl-5">
              {neighbours?.map(n => (
                <li key={n.guideId}>
                  <span className="font-medium text-garden-100">{guideById(n.guideId)?.name ?? n.guideId}</span>: {n.reason}{' '}
                  <span className="text-garden-300">({evidenceLabel(n.evidence)})</span>
                  <Flag guideId={guide.id} slot={`neighbour:${n.guideId}`} />
                </li>
              ))}
            </ul>
          </Part>
        ))}
        {guide.otherNeighbours?.length ? (
          <Part title="Other neighbours">
            <ul className="list-disc pl-5">
              {guide.otherNeighbours.map(n => (
                <li key={`${n.role}-${n.name}`}>
                  <span className="font-medium text-garden-100">{n.name}</span> ({n.role === 'good' ? 'grows well with' : 'keep apart from'}): {n.reason}{' '}
                  <span className="text-garden-300">({evidenceLabel(n.evidence)})</span>
                </li>
              ))}
            </ul>
          </Part>
        ) : null}
        {guide.neighbourNote && <p className="text-sm text-garden-200">{guide.neighbourNote}</p>}
        <OtherFlags guideId={guide.id} section="companions" shown={shown} />
        <ReviewLine guide={guide} section="companions" />
      </Fold>
    </section>
  );
}
