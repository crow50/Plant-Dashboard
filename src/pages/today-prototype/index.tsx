// PROTOTYPE (throwaway). Question (issue #42): how should the Today view look and behave on a phone?
// Three variants of the existing /dashboard route, switchable with ?variant=A|B|C (and ?weather=both|rain|frost|none).
// Rendered in a phone-width column so a desktop browser reads like a phone. State is in-memory only; no real data.
// Mounted from src/pages/Dashboard.tsx. Delete this directory and that hook when the decision is folded in.
import { useSearchParams } from 'react-router-dom';
import { useToday, Wx, WX_OPTIONS } from './data';
import { PrototypeSwitcher, UndoToast } from './shared';
import VariantA from './VariantA';
import VariantB from './VariantB';
import VariantC from './VariantC';

export const VARIANTS = ['A', 'B', 'C'];

export default function TodayPrototype() {
  const [params] = useSearchParams();
  const variant = VARIANTS.includes(params.get('variant') ?? '') ? (params.get('variant') as string) : 'A';
  const wxParam = params.get('weather') as Wx | null;
  const wx: Wx = wxParam && WX_OPTIONS.includes(wxParam) ? wxParam : 'both';
  const today = useToday();
  return (
    <div className="mx-auto w-full max-w-[430px] space-y-4 pb-32">
      {/* The real header nav is wider than a phone (layout viewport grows to ~500px, which breaks fixed
          elements). Hide its labels while prototyping. Finding: the app shell needs a phone navigation pattern. */}
      <style>{'header nav span, header > div > span { display: none; }'}</style>
      {variant === 'A' && <VariantA today={today} wx={wx} />}
      {variant === 'B' && <VariantB today={today} wx={wx} />}
      {variant === 'C' && <VariantC today={today} wx={wx} />}
      <UndoToast today={today} />
      <PrototypeSwitcher variants={VARIANTS} current={variant} wx={wx} />
    </div>
  );
}
