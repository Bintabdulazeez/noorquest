import type { Tables } from '@/lib/database.types';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Bell, CalendarCheck, CheckCheck, Flag, Sparkles, Users, Info } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { cn, relativeTime } from '@/lib/utils';

const ICONS = { daily_challenge: CalendarCheck, achievement: Award, milestone: Flag, parent_summary: Users, new_quiz: Sparkles, system: Info } as const;
const PAGE = 20;

export default function NotificationsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useInfiniteQuery({
    queryKey: ['notifications'],
    initialPageParam: 0,
    getNextPageParam: (last: Tables<'notifications'>[], all: Tables<'notifications'>[][]) => (last.length === PAGE ? all.length : undefined),
    queryFn: async ({ pageParam }: { pageParam: number }) => {
      const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).range(pageParam * PAGE, pageParam * PAGE + PAGE - 1);
      if (error) throw error;
      return data as Tables<'notifications'>[];
    },
  });
  const items = q.data?.pages.flat() ?? [];
  const refresh = () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['unread'] }); };

  async function open(n: (typeof items)[number]) {
    if (!n.read_at) { await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); refresh(); }
    if (n.link) navigate(n.link);
  }
  async function markAll() { await supabase.rpc('mark_all_notifications_read'); refresh(); }

  return (
    <>
      <PageHeader title="Notifications" action={items.some((n) => !n.read_at) && <Button variant="outline" onClick={markAll}><CheckCheck /> Mark all read</Button>} />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending && <Skeleton className="h-80" />}
      {q.data && items.length === 0 && <EmptyState icon={Bell} title="You're all caught up" body="Achievements, challenges and new quizzes will show up here." />}
      {items.length > 0 && (
        <Card className="overflow-hidden">
          <ul>
            {items.map((n) => {
              const Icon = ICONS[n.type as keyof typeof ICONS] ?? Bell;
              return (
                <li key={n.id} className="border-b border-purple-50 last:border-0">
                  <button onClick={() => open(n)} className={cn('flex w-full items-start gap-4 px-5 py-4 text-left hover:bg-mist', !n.read_at && 'bg-purple-50/60')}>
                    <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', n.read_at ? 'bg-ink-100 text-ink-500' : 'bg-gold-100 text-gold-700')}><Icon className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-purple-900', !n.read_at && 'font-semibold')}>{n.title}</p>
                      {n.body && <p className="text-sm text-ink-600">{n.body}</p>}
                      <p className="mt-1 text-xs text-ink-400">{relativeTime(n.created_at)}</p>
                    </div>
                    {!n.read_at && <span className="mt-2 size-2.5 rounded-full bg-gold" aria-label="unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {q.hasNextPage && <div className="p-4 text-center"><Button variant="ghost" onClick={() => q.fetchNextPage()} loading={q.isFetchingNextPage}>Load more</Button></div>}
        </Card>
      )}
    </>
  );
}
