import { Link } from 'react-router-dom';
import { Clock, Gauge } from 'lucide-react';
import { DynamicIcon, accentOf } from '@/components/brand/icons';
import { Badge } from '@/components/ui/misc';
import { cn, difficultyLabel } from '@/lib/utils';
import type { QuizCard } from './api';

const DIFF_TONE: Record<string, 'purple' | 'gold' | 'pink' | 'ink'> = { beginner: 'gold', easy: 'gold', intermediate: 'purple', advanced: 'pink', expert: 'pink' };
export function DifficultyBadge({ d }: { d: string }) {
  return <Badge tone={DIFF_TONE[d] ?? 'ink'}><Gauge /> {difficultyLabel(d)}</Badge>;
}

export function QuizTile({ q, className }: { q: QuizCard; className?: string }) {
  const a = accentOf(q.accent);
  return (
    <Link to={`/app/quiz/${q.id}`} className={cn('group flex gap-4 rounded-2xl border border-purple-100 bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lift', className)}>
      <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', a.bg, a.text)}><DynamicIcon name={q.icon} className="size-6" /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-500">{q.category_name}</p>
        <p className="truncate font-semibold text-purple-900 group-hover:text-royal">{q.title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2"><DifficultyBadge d={q.difficulty} /><span className="flex items-center gap-1 text-xs text-ink-500"><Clock className="size-3" /> {q.estimated_minutes} min</span></div>
      </div>
    </Link>
  );
}

export function ScoreRing({ pct, size = 120, stroke = 12, children }: { pct: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#EAE4F4" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, Math.max(0, pct)) / 100)} style={{ transition: 'stroke-dashoffset 1s ease' }} />
        <defs><linearGradient id="ring"><stop offset="0" stopColor="#F2B84B" /><stop offset="1" stopColor="#E09D24" /></linearGradient></defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
