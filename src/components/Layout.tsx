import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { CalendarCheck, Package, Settings, Sprout } from 'lucide-react';
import { pageTitle } from './pageTitle';

const TABS = [
  { to: '/', label: 'Today', Icon: CalendarCheck },
  { to: '/garden', label: 'Garden', Icon: Sprout },
  { to: '/shed', label: 'Shed', Icon: Package },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = pageTitle(pathname);
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-garden-700 bg-garden-800 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <span className="text-lg font-semibold text-white">Plant Dashboard</span>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 p-4 pb-28">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-garden-700 bg-garden-800 px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => (isActive ? 'nav-link-active' : 'nav-link')}
          >
            <Icon size={20} aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
