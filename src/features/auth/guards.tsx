import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, PauseCircle } from 'lucide-react';
import { useAuth, homePathFor, type Role } from './AuthProvider';
import { Spinner } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';

export function FullPageSpinner() {
  return <div className="grid min-h-dvh place-items-center bg-mist"><Spinner label="Loading your account" /></div>;
}

/** Client-side guard for UX only. Every privileged operation is enforced again by RLS and RPC checks. */
export function RequireAuth({ children, roles, parentOnly }: { children: ReactNode; roles?: Role[]; parentOnly?: boolean }) {
  const auth = useAuth();
  const loc = useLocation();
  if (auth.loading) return <FullPageSpinner />;
  if (!auth.session) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (auth.profile?.status === 'suspended') return <Blocked title="Account suspended" body="This account has been suspended. Please contact support if you think this is a mistake." />;
  const allowed = (!roles || roles.some((r) => auth.roles.includes(r))) && (!parentOnly || auth.isParent || auth.isAdmin);
  if (!allowed) return <AccessDenied />;
  return <>{children}</>;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const params = new URLSearchParams(useLocation().search);
  if (auth.loading) return <FullPageSpinner />;
  if (auth.session && !auth.recovery) return <Navigate to={params.get('next') || homePathFor(auth)} replace />;
  return <>{children}</>;
}

export function AccessDenied() {
  const auth = useAuth();
  return <Blocked title="This area isn't for your account" body="You don't have permission to view this page." action={<Button asChild><Link to={homePathFor(auth)}>Go to my dashboard</Link></Button>} />;
}

export function PausedBanner() {
  const { profile } = useAuth();
  if (profile?.status !== 'paused') return null;
  return (
    <div role="status" className="flex items-center gap-3 rounded-2xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm text-gold-700">
      <PauseCircle className="size-5 shrink-0" /> Learning is paused on this account by a parent. You can still look around, but quizzes are locked.
    </div>
  );
}

function Blocked({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  const { signOut } = useAuth();
  return (
    <div className="grid min-h-dvh place-items-center bg-mist p-6">
      <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-lift">
        <ShieldAlert className="mx-auto size-12 text-rose-500" />
        <h1 className="mt-4 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-ink-500">{body}</p>
        <div className="mt-6 flex justify-center gap-3">{action}<Button variant="outline" onClick={signOut}>Sign out</Button></div>
      </div>
    </div>
  );
}
