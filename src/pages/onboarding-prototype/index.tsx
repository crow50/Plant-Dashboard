// PROTOTYPE (throwaway). Question (issue #55): how does the owner set up the app on a phone: Garden (location,
// Hardiness Zone), first Area, first Plant, and a fast route to a useful Today?
// Three variants of the existing first-run Setup, switchable with ?onboarding=A|B|C (and &lookup=ok|notfound|offline
// to simulate the zone service). Rendered in a phone-width frame. In-memory only; the lookup and phone location are
// simulated. Mounted from src/App.tsx. Delete this directory and that hook when the decision is folded in.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LOOKUP_OPTIONS, type LookupMode } from './data';
import { Frame, PrototypeSwitcher } from './shared';
import VariantA from './VariantA';
import VariantB from './VariantB';
import VariantC from './VariantC';

export const VARIANTS = ['A', 'B', 'C'];

export default function OnboardingPrototype() {
  const [params] = useSearchParams();
  const [run, setRun] = useState(0);
  const p = params.get('onboarding') ?? 'A';
  const variant = VARIANTS.includes(p) ? p : 'A';
  const l = params.get('lookup') as LookupMode | null;
  const lookup: LookupMode = l && LOOKUP_OPTIONS.includes(l) ? l : 'ok';
  return (
    <div className="min-h-screen bg-black/40">
      <Frame key={`${variant}-${run}`}>
        {variant === 'A' && <VariantA lookup={lookup} />}
        {variant === 'B' && <VariantB lookup={lookup} />}
        {variant === 'C' && <VariantC lookup={lookup} />}
      </Frame>
      <PrototypeSwitcher variants={VARIANTS} current={variant} lookup={lookup} onRestart={() => setRun(r => r + 1)} />
    </div>
  );
}
