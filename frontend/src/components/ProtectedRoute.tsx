import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../lib/auth.tsx';
import type { UserRole } from '../lib/types.ts';

export function ProtectedRoute({
  children,
  requireRole,
}: {
  children: ReactNode;
  requireRole?: UserRole;
}) {
  const { user, token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 font-mono text-xs tracking-widest text-[#57524A] uppercase">
        Verifying box-office pass...
      </div>
    );
  }

  if (!token || !user) {
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  if (requireRole && user.role !== requireRole) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <div className="border border-[#D9381E] bg-[#FAF7F0] p-8">
          <p className="font-mono text-xs font-semibold tracking-widest text-[#D9381E] uppercase">
            403 &middot; Backstage Restricted
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold">Admin credentials required</h1>
          <p className="mt-2 text-sm text-[#57524A]">
            Only backstage operators can manage listings or replenish inventory.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-block border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-xs tracking-wider text-[#F6F2E9] uppercase"
          >
            Return to listings
          </Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
