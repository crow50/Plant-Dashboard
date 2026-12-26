// One Plant Guide read on its own (issue #221): everything in the file, grouped by the section a reviewer signs.
import { useLayoutEffect, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { issues } from 'virtual:plant-guides';
import { BackLink } from '../components/BackLink';
import { STAGES } from '../guides/constants';
import Toxicity from '../guides/Toxicity';
import type { BuiltInGuide } from '../guides/schema';
import type { Recurrence, TaskKind } from '../db/records';
import { CustomGuidePage } from './CustomGuidePages';
import SourceCheck from './SourceCheck';
import {
  everyText,
  factRows,
  guideById,
  KIND_LABELS,
  plantingText,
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

function Signed({ guide, section, title, children }: { guide: BuiltInGuide; section: Section; title: string; children: ReactNode }) {
  return (
    <section className="card space-y-3 p-4" aria-label={title}>
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      <p className={`text-sm ${guide.reviews[section] ? 'text-garden-200' : 'text-amber-200'}`}>
        {stampText(guide, section)}
        {guide.reviews[section] && `, at revision ${guide.reviews[section].revision}`}.
      </p>
      <SourceCheck guideId={guide.id} section={section} />
      {children}
    </section>
  );
}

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
        <Link to={`/plants/new?guide=${guide.id}`} className="btn-secondary inline-block">
          Add a Plant
        </Link>
      </header>
      <Facts guide={guide} />
      <Feeding guide={guide} />
      <Companions guide={guide} />
      <section className="space-y-2 text-sm text-garden-200" aria-label="Sources">
        <h2 className="text-lg font-semibold text-white">Sources</h2>
        <ul className="space-y-2">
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
        <p className="text-garden-300">
          Revision {guide.revision}, {guide.revisedOn}.
        </p>
        <a href={`${FILES}/${guide.id}.yaml`} className="inline-flex min-h-11 items-center underline" target="_blank" rel="noopener noreferrer">
          Guide file: {guide.id}.yaml
        </a>
      </section>
    </div>
  );
}

function Facts({ guide }: { guide: BuiltInGuide }) {
  const tasks = (Object.entries(guide.tasks) as [TaskKind, Recurrence][]).filter(([kind]) => kind !== 'feed');
  return (
    <Signed guide={guide} section="core" title="Facts">
      {guide.description && <p className="text-sm text-garden-100">{guide.description}</p>}
      <dl className="grid grid-cols-2 gap-2 text-sm text-garden-200">
        {[
          ...factRows(guide),
          ['Chill hours', guide.chillHours !== undefined ? String(guide.chillHours) : undefined],
        ].map(([term, value]) => (
          <div key={term} className="contents">
            <dt>{term}</dt>
            <dd>{value ?? 'Not set'}</dd>
          </div>
        ))}
      </dl>
      {guide.lifecycleNote && <p className="text-sm text-garden-200">{guide.lifecycleNote}</p>}
      {guide.careNotes && (
        <Part title="Care">
          <p>{guide.careNotes}</p>
        </Part>
      )}
      {guide.advisory && (
        <Part title="Good to know">
          <p>{guide.advisory}</p>
        </Part>
      )}
      <Part title="Care schedule">
        <Schedule tasks={tasks} />
      </Part>
      {guide.plantingWindows && guide.plantingWindows.length > 0 && (
        <Part title="How to start it">
          <ul className="list-disc pl-5">
            {guide.plantingWindows.map((window, i) => (
              <li key={i}>
                {plantingText(window)} (Zones {window.zones.min} to {window.zones.max})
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
      {guide.risks && guide.risks.length > 0 && (
        <Part title="Pests and diseases">
          <ul className="list-disc pl-5">
            {guide.risks.map(({ issueId, note }) => (
              <li key={issueId}>
                <span className="font-medium text-garden-100">{issues[issueId]?.name ?? issueId}</span>
                {note && `: ${note}`}
                {issues[issueId] && <span className="block text-garden-300">{issues[issueId].prevention}</span>}
              </li>
            ))}
          </ul>
        </Part>
      )}
      <Toxicity toxicity={guide.toxicity} />
    </Signed>
  );
}

function Schedule({ tasks }: { tasks: [TaskKind, Recurrence][] }) {
  if (tasks.length === 0) return <p>None.</p>;
  return (
    <ul className="list-disc pl-5">
      {tasks.map(([kind, r]) => (
        <li key={kind}>
          {KIND_LABELS[kind]} {everyText(r.everyDays)}
          {seasonText(r.window)}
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
    <Signed guide={guide} section="feeding" title="Feeding">
      <p className="text-sm text-garden-200">
        {guide.feederClass ? `${words(guide.feederClass)} feeder.` : 'Feeder class not set.'} Always check your product label.
      </p>
      {feed && (
        <div className="text-sm text-garden-200">
          <Schedule tasks={[['feed', feed]]} />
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
    </Signed>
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
  return (
    <Signed guide={guide} section="companions" title="Companions">
      {lists.map(([title, neighbours]) => (
        <Part key={title} title={title}>
          {!neighbours?.length && <p>None listed.</p>}
          <ul className="list-disc pl-5">
            {neighbours?.map(n => (
              <li key={n.guideId}>
                <span className="font-medium text-garden-100">{guideById(n.guideId)?.name ?? n.guideId}</span>: {n.reason}{' '}
                <span className="text-garden-300">({evidenceLabel(n.evidence)})</span>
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
    </Signed>
  );
}
