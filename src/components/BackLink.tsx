// The way back, on every screen that has one (issue #202): white, normal size, the same arrow as the bottom
// bar's icons, and 44 px high to tap. A Link goes to an address; a button steps back inside a screen.
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const CLASS = 'inline-flex min-h-11 items-center gap-2 text-base text-white';

/**
 * Named "Back to Garden" for a screen reader, which still holds the visible word (WCAG 2.5.3) and keeps it
 * apart from the bottom bar's own "Garden" link. `plain` leaves the name as it reads ("Back").
 */
export function BackLink({ to, children, plain = false }: { to: string; children: string; plain?: boolean }) {
  return (
    <Link to={to} className={CLASS} aria-label={plain ? undefined : `Back to ${children}`}>
      <ArrowLeft size={20} aria-hidden />
      {children}
    </Link>
  );
}

export function BackButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={CLASS} onClick={onClick}>
      <ArrowLeft size={20} aria-hidden />
      {children}
    </button>
  );
}
