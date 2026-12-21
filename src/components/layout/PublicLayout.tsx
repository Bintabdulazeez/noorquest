import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { useAuth, homePathFor } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';

const links = [
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/#categories', label: 'Subjects' },
  { to: '/#parents', label: 'For parents' },
  { to: '/#faq', label: 'FAQ' },
];

export function PublicLayout() {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-purple-100/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {links.map((l) => <a key={l.to} href={l.to} className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-600 hover:bg-purple-50 hover:text-purple-900">{l.label}</a>)}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {auth.session ? <Button asChild><Link to={homePathFor(auth)}>My dashboard</Link></Button> : (
              <><Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button><Button asChild variant="gold"><Link to="/register">Start learning free</Link></Button></>
            )}
          </div>
          <button className="rounded-xl p-2 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
        <div className={cn('border-t border-purple-100 bg-white px-5 py-4 md:hidden', open ? 'block' : 'hidden')}>
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {links.map((l) => <a key={l.to} href={l.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-semibold text-ink-700 hover:bg-purple-50">{l.label}</a>)}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {auth.session ? <Button asChild className="col-span-2"><Link to={homePathFor(auth)}>My dashboard</Link></Button> : (
              <><Button asChild variant="outline"><Link to="/login">Sign in</Link></Button><Button asChild variant="gold"><Link to="/register">Join free</Link></Button></>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="bg-deep pattern-stars text-purple-200">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">Joyful, age-appropriate Islamic learning for children — built with care for accuracy, privacy and healthy habits.</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gold">Learn</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><a href="/#categories" className="hover:text-white">Subjects</a></li>
            <li><Link to="/register" className="hover:text-white">Create an account</Link></li>
            <li><Link to="/register?type=parent" className="hover:text-white">Parent accounts</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gold">Support</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link to="/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link to="/terms" className="hover:text-white">Terms of use</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-purple-300">© {new Date().getFullYear()} Noor Quest. Made with love for young learners.</div>
    </footer>
  );
}

export function NavItem({ to, children, end }: { to: string; children: React.ReactNode; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors [&_svg]:size-5', isActive ? 'bg-white/12 text-white' : 'text-purple-200 hover:bg-white/8 hover:text-white')}>
      {children}
    </NavLink>
  );
}
