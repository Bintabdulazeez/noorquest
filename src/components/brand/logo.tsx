import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-9', className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#30204F" />
      <g transform="translate(32 32)">
        <rect x="-14" y="-14" width="28" height="28" rx="3" fill="#F2B84B" />
        <rect x="-14" y="-14" width="28" height="28" rx="3" fill="#F2B84B" transform="rotate(45)" />
        <circle r="8" fill="#30204F" />
        <circle r="4.5" fill="#FFF4E5" />
      </g>
    </svg>
  );
}

export function Logo({ to = '/', light = false, className }: { to?: string; light?: boolean; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 rounded-xl', className)} aria-label="Noor Quest home">
      <LogoMark />
      <span className={cn('font-display text-xl font-bold tracking-tight', light ? 'text-white' : 'text-purple-900')}>
        Noor<span className="text-gold-500">Quest</span>
      </span>
    </Link>
  );
}
