// A link to something that is gone (a bookmark, a deleted Plant opened from another tab) lands on the screen
// above it with a line saying so, rather than silently (issue #183).
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { isQuiet } from './notFound';

/** Send the owner up a level, saying what was not found. */
export function NotFoundRedirect({ to, what }: { to: string; what: string }) {
  const [quiet] = useState(isQuiet);
  return <Navigate to={to} replace state={quiet ? undefined : { notFound: what }} />;
}

/** The line a redirect leaves. Shown once: the history entry is cleared so a reload does not repeat it. */
export default function NotFoundNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const [what] = useState(() => (location.state as { notFound?: string } | null)?.notFound);

  useEffect(() => {
    if (what) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    // Once, for the visit that carried it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!what) return null;
  return (
    <p role="status" className="card-sm p-3 text-sm text-amber-200">
      That {what} isn't here any more. It may have been deleted.
    </p>
  );
}
