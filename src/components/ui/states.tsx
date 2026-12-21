import type { LucideIcon } from 'lucide-react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './button';
import { friendlyError } from '@/lib/errors';
import { cn } from '@/lib/utils';

export function EmptyState({ icon: Icon = Inbox, title, body, action, className }: { icon?: LucideIcon; title: string; body?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-purple-100 bg-white/60 px-6 py-12 text-center', className)}>
      <div className="grid size-14 place-items-center rounded-2xl bg-purple-50 text-purple-500"><Icon className="size-7" /></div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="max-w-sm text-sm text-ink-500">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-10 text-center', className)}>
      <AlertCircle className="size-8 text-rose-500" />
      <p className="max-w-md text-sm font-medium text-rose-700">{friendlyError(error)}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw /> Try again</Button>}
    </div>
  );
}
