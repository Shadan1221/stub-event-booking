import { LogOut, Ticket } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth } from '../lib/auth.tsx';

export function Navbar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `border-b-2 px-1 py-1.5 font-mono text-xs tracking-wider uppercase transition-colors ${
      isActive
        ? 'border-[#D9381E] font-semibold text-[#171614]'
        : 'border-transparent text-[#57524A] hover:text-[#171614]'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#171614] bg-[#F6F2E9]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <NavLink to="/events" className="flex items-center gap-2 text-[#171614]">
            <span className="inline-flex h-8 w-8 items-center justify-center border border-[#171614] bg-[#171614] text-[#F6F2E9]">
              <Ticket className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">STUB</span>
          </NavLink>

          <nav aria-label="Primary navigation" className="flex items-center gap-5">
            <NavLink to="/events" className={linkClass}>
              What&apos;s On
            </NavLink>
            <NavLink to="/bookings" className={linkClass}>
              My Bookings
            </NavLink>
            {user.role === 'ADMIN' && (
              <NavLink to="/admin" className={linkClass}>
                Backstage
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-xs text-[#57524A] sm:inline">
            {user.name}{' '}
            <span className="border border-[#D3CBB9] bg-[#EFE9DC] px-1.5 py-0.5 text-[10px] uppercase">
              {user.role}
            </span>
          </span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 border border-[#171614] px-3 py-1.5 font-mono text-xs tracking-wider uppercase hover:bg-[#171614] hover:text-[#F6F2E9]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
