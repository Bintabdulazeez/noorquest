import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Logo } from '@/components/brand/logo';
import { Avatar } from '@/components/brand/icons';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export type NavLinkDef = { to: string; label: string; icon: LucideIcon; end?: boolean; mobile?: boolean };

export function AppShell({ nav, title, footer, base }: { nav: NavLinkDef[]; title: string; footer?: ReactNode; base: '/app' | '/parent' | '/admin' }) {
  const { profile, signOut, session } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const unread = useQuery({
    queryKey: ['unread', session?.user.id],
    enabled: !!session,
    refetchInterval: 60_000,
    queryFn: async () => (await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)).count ?? 0,
  });

  async function logout() { await signOut(); navigate('/', { replace: true }); }

  const sidebar = (
    <div className="flex h-full flex-col bg-deep pattern-stars px-4 py-5">
      <div className="flex items-center justify-between px-2"><Logo light to="/" /><button className="rounded-lg p-1.5 text-purple-200 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
      <p className="mt-6 px-3 text-xs font-semibold uppercase tracking-wider text-gold/80">{title}</p>
      <nav aria-label={title} className="mt-2 flex flex-col gap-1">
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
            className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors', isActive ? 'bg-white/15 text-white shadow-inner' : 'text-purple-200 hover:bg-white/10 hover:text-white')}>
            <n.icon className="size-5" aria-hidden /> {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto space-y-3 pt-6">
        {footer}
        <div className="flex items-center gap-3 rounded-2xl bg-white/8 p-3">
          <Avatar name={profile?.avatar} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{profile?.display_name}</p>
            <p className="truncate text-xs text-purple-300">{profile?.nickname}</p>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-purple-200 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></button>
        </div>
      </div>
    </div>
  );

  const mobileNav = nav.filter((n) => n.mobile).slice(0, 5);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <a href="#app-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-purple-950/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 shadow-lift">{sidebar}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-purple-100/70 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <button className="rounded-xl p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="lg:hidden"><Logo /></div>
          <div className="ml-auto flex items-center gap-2">
            <Link to={`${base}/notifications`} className="relative rounded-xl p-2.5 text-purple-800 hover:bg-purple-50" aria-label={`Notifications${unread.data ? `, ${unread.data} unread` : ''}`}>
              <Bell className="size-5" />
              {!!unread.data && <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-purple-900">{unread.data > 9 ? '9+' : unread.data}</span>}
            </Link>
            <Link to={base === '/admin' ? '/admin/settings/account' : `${base}/settings`} aria-label="Account settings" className="rounded-2xl"><Avatar name={profile?.avatar} size="sm" /></Link>
          </div>
        </header>
        <main id="app-main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
          <Outlet />
        </main>
        {mobileNav.length > 0 && (
          <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 grid border-t border-purple-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" style={{ gridTemplateColumns: `repeat(${mobileNav.length}, 1fr)` }}>
            {mobileNav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold', isActive ? 'text-purple-900' : 'text-ink-400')}>
                {({ isActive }) => (<><span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', isActive && 'bg-gold-100')}><n.icon className="size-5" /></span>{n.label}</>)}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action, eyebrow }: { title: string; subtitle?: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-xs font-bold uppercase tracking-wider text-gold-600">{eyebrow}</p>}
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
