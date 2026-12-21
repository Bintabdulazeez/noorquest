import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { cn, formatDate, formatDuration } from '@/lib/utils';

const PAGE = 15;

export default function HistoryPage() {
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ['history', page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error, count } = await supabase.from('quiz_results')
        .select('attempt_id, percentage, passed, points_earned, time_taken_seconds, correct_count, total_questions, created_at, quiz_attempts(quiz_snapshot, attempt_number)', { count: 'exact' })
        .order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
  });
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE)) : 1;
  return (
    <>
      <PageHeader eyebrow="Progress" title="Quiz history" subtitle="Every quiz you have completed, with your corrections." />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending && <Skeleton className="h-96" />}
      {q.data && q.data.total === 0 && <EmptyState icon={History} title="No quizzes yet" body="Your completed quizzes will appear here." action={<Button asChild><Link to="/app/categories">Find a quiz</Link></Button>} />}
      {q.data && q.data.total > 0 && (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-purple-50">
            {q.data.rows.map((r) => {
              const snap = (r.quiz_attempts as unknown as { quiz_snapshot: { title: string; category_name: string }; attempt_number: number } | null);
              return (
                <li key={r.attempt_id}>
                  <Link to={`/app/results/${r.attempt_id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-mist">
                    <span className={cn('grid size-12 place-items-center rounded-xl font-display font-bold', r.passed ? 'bg-gold-100 text-gold-700' : 'bg-rose-50 text-rose-600')}>{Math.round(Number(r.percentage))}%</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-purple-900">{snap?.quiz_snapshot.title ?? 'Quiz'}</p>
                      <p className="text-sm text-ink-500">{snap?.quiz_snapshot.category_name} · {formatDate(r.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-ink-500">
                      <span>{r.correct_count}/{r.total_questions}</span><span>·</span><span>{formatDuration(r.time_taken_seconds)}</span>
                      <Badge tone="gold">+{r.points_earned}</Badge>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-purple-50 px-5 py-3 text-sm">
            <span className="text-ink-500">Page {page + 1} of {pages} · {q.data.total} results</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft /></Button>
              <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight /></Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
