import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Crown, EyeOff, Medal, Trophy } from 'lucide-react';
import { PageHeader } from '@/components/layout/AppShell';
import { Avatar } from '@/components/brand/icons';
import { Card } from '@/components/ui/card';
import { Skeleton, Tabs, TabsList, TabsTrigger } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { cn } from '@/lib/utils';
import { rpc } from './api';

type LB = { period: string; visible: boolean; entries: { rank: number; nickname: string; avatar: string; points: number; level: number; is_me: boolean }[]; me: { points: number; rank: number | null } | null };

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<'weekly' | 'all_time'>('weekly');
  const q = useQuery({ queryKey: ['leaderboard', period], queryFn: () => rpc<LB>('get_leaderboard', { p_period: period, p_limit: 50 }) });
  return (
    <>
      <PageHeader eyebrow="Community" title="Leaderboard" subtitle="Friendly encouragement — everyone appears by nickname only."
        action={<Tabs value={period} onValueChange={(v) => setPeriod(v as typeof period)}><TabsList><TabsTrigger value="weekly">This week</TabsTrigger><TabsTrigger value="all_time">All time</TabsTrigger></TabsList></Tabs>} />
      {q.data && !q.data.visible && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-cream px-4 py-3 text-sm text-purple-900"><EyeOff className="size-4 shrink-0" /> You are hidden from the leaderboard. You can change this in <Link to="/app/settings" className="font-semibold underline">Settings</Link>{' '}(learners under 13 need a parent to turn it on).</p>
      )}
      {q.data?.me && q.data.visible && q.data.me.rank && (
        <Card className="mb-4 flex items-center gap-4 bg-royal p-4 text-white"><Trophy className="size-6 text-gold" /><p>You are <strong>#{q.data.me.rank}</strong> with <strong>{q.data.me.points}</strong> points {period === 'weekly' ? 'this week' : 'overall'}.</p></Card>
      )}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending && <Skeleton className="h-96" />}
      {q.data && q.data.entries.length === 0 && <EmptyState icon={Trophy} title="No one on the board yet" body="Complete a quiz to earn points this week." />}
      {q.data && q.data.entries.length > 0 && (
        <Card className="overflow-hidden">
          <ol>
            {q.data.entries.map((e) => (
              <li key={`${e.rank}-${e.nickname}`} className={cn('flex items-center gap-4 border-b border-purple-50 px-5 py-3 last:border-0', e.is_me && 'bg-gold-50')}>
                <span className={cn('grid size-9 place-items-center rounded-xl font-display font-bold', e.rank === 1 ? 'bg-gold text-purple-900' : e.rank <= 3 ? 'bg-purple-100 text-purple-800' : 'text-ink-500')}>
                  {e.rank === 1 ? <Crown className="size-5" /> : e.rank <= 3 ? <Medal className="size-5" /> : e.rank}
                </span>
                <Avatar name={e.avatar} size="sm" />
                <div className="min-w-0 flex-1"><p className="truncate font-semibold text-purple-900">{e.nickname}{e.is_me && ' (you)'}</p><p className="text-xs text-ink-500">Level {e.level}</p></div>
                <span className="font-display font-bold text-purple-900">{e.points.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <p className="mt-4 text-center text-xs text-ink-400">Learning is not a race — the best deeds are those done consistently, even if small.</p>
    </>
  );
}
