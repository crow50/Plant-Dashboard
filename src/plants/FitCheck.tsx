// How a guide fits an Area (issues #82, #58): a pH range bar against the latest Soil Test, and the Fit check
// card on the Add a Plant screen. Advisory only: nothing here blocks adding.
import { evidenceText, phFit, wordBad, wordGood, type Meeting } from '../areas/neighbours';
import type { GuideView } from './guides';

const LOW = 3.5;
const HIGH = 9;

/** The guide's pH range, with a marker where the Area's Soil Test is. */
export function PhBar({ guide, ph, from }: { guide: Pick<GuideView, 'name' | 'soilPh'>; ph?: number; from?: string }) {
  if (!guide.soilPh) return <p className="text-xs text-garden-300">This guide gives no pH range.</p>;
  const { min, max } = guide.soilPh;
  const low = Math.min(LOW, min);
  const high = Math.max(HIGH, max, ph ?? 0);
  const at = (value: number) => `${((value - low) / (high - low)) * 100}%`;
  const fit = phFit(guide, ph);
  const says =
    ph === undefined
      ? 'No soil test with a pH in this Area.'
      : `${from ?? 'The Area'} has pH ${ph}, ${fit === 'ok' ? 'inside' : 'outside'} that range.`;
  return (
    <div className="space-y-1">
      <div className="relative h-3 rounded-full bg-garden-700" role="img" aria-label={`${guide.name} likes pH ${min} to ${max}. ${ph === undefined ? 'No soil test pH to compare.' : `Soil test pH ${ph}, ${fit === 'ok' ? 'inside' : 'outside'} that range.`}`}>
        <div className="absolute h-3 rounded-full bg-emerald-600/70" style={{ left: at(min), width: `${((max - min) / (high - low)) * 100}%` }} />
        {ph !== undefined && <div className={`absolute -top-1 h-5 w-1 rounded ${fit === 'ok' ? 'bg-white' : 'bg-red-400'}`} style={{ left: at(ph) }} />}
      </div>
      <p className="text-xs text-garden-200">
        {guide.name} likes pH {min} to {max}. {says}
      </p>
    </div>
  );
}

export interface FitCheckProps {
  guide: GuideView;
  areaName: string;
  meetings: readonly Meeting[];
  ph?: number;
  phFrom?: string;
  /** Other Areas it would fit better in. */
  betterAreas: readonly { id: string; name: string }[];
  /** Offered only when a pairing exists and the Area is not a Guild. */
  guildOffer: boolean;
  concern: boolean;
  onPickArea: (id: string) => void;
  onMakeGuild: () => void;
}

export default function FitCheck({ guide, areaName, meetings, ph, phFrom, betterAreas, guildOffer, concern, onPickArea, onMakeGuild }: FitCheckProps) {
  const pairings = meetings.filter(m => m.kind === 'good');
  return (
    <section className="card-sm space-y-3 p-3" aria-label="Fit check">
      <div className="flex items-center justify-between gap-2 text-white">
        <h2 className="font-semibold">Fit check</h2>
        <span className={concern ? 'text-sm text-amber-200' : 'text-sm text-emerald-300'}>{concern ? 'Worth a look' : 'No concerns'}</span>
      </div>
      <div>
        <h3 className="text-xs uppercase text-garden-300">Neighbours in {areaName}</h3>
        {meetings.length === 0 && <p className="text-sm text-garden-200">No known relationships here.</p>}
        {meetings.map(m => (
          <p key={m.key} className={`text-sm ${m.kind === 'bad' ? 'text-red-200' : 'text-emerald-200'}`}>
            {m.kind === 'bad' ? '✕' : '♥'} {m.other.name} ({m.kind === 'bad' ? wordBad(m.evidence) : wordGood(m.evidence)}): {m.reason}{' '}
            <span className="opacity-80">({evidenceText(m.evidence)})</span>
          </p>
        ))}
      </div>
      <div>
        <h3 className="text-xs uppercase text-garden-300">Soil</h3>
        <PhBar guide={guide} ph={ph} from={phFrom} />
      </div>
      {guide.advisory && (
        <div>
          <h3 className="text-xs uppercase text-garden-300">Note</h3>
          <p className="text-sm text-amber-200">{guide.advisory}</p>
        </div>
      )}
      {betterAreas.length > 0 && concern && (
        <div>
          <h3 className="text-xs uppercase text-garden-300">Fits better in</h3>
          <div className="flex flex-wrap gap-2">
            {betterAreas.map(a => (
              <button key={a.id} type="button" className="btn-secondary" onClick={() => onPickArea(a.id)}>
                {a.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {guildOffer && (
        <button type="button" className="btn-secondary w-full" onClick={onMakeGuild}>
          {pairings.length} {pairings.length === 1 ? 'pairing' : 'pairings'} here: turn {areaName} into a Guild?
        </button>
      )}
    </section>
  );
}
