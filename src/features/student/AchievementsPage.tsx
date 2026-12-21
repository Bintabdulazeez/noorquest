import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/layout/AppShell';
import { DynamicIcon } from '@/components/brand/icons';
import { Badge, Progress, Skeleton } from '@/components/ui/misc';
import { ErrorState } from '@/components/ui/states';
import { Card } from '@/components/ui/card';
import { levelProgress, levelTitle } from '@/lib/levels';
import { cn, formatDate } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';

export default function AchievementsPage() {
  const { profile } = useAuth();
  const q = useQuery({
    queryKey: ['achievements'],
    queryFn: async () => {
      const [b, mine] = await Promise.all([
        supabase.from('badges').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('student_badges').select('badge_id, awarded_at').eq('user_id', profile!.id),
      ]);
      if (b.error) throw b.error;
      return { badges: b.data, owned: new Map((mine.data ?? []).map((m) => [m.badge_id, m.awarded_at])) };
    },
    enabled: !!profile,
  });
  const lp = levelProgress(profile?.total_points ?? 0);
  return (
    <>
      <PageHeader eyebrow="Rewards" title="Achievements" subtitle="Badges celebrate real learning milestones." />
      <Card className="mb-6 flex flex-wrap items-center gap-5 p-6">
        <span className="grid size-16 place-items-center rounded-2xl bg-royal font-display text-2xl font-bold text-gold">{lp.level}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-purple-900">Level {lp.level}: {levelTitle(lp.level)}</p>
          <p className="text-sm text-ink-500">{profile?.total_points ?? 0} points · {lp.toNext} more to reach {levelTitle(lp.level + 1)}</p>
          <Progress value={lp.pct} className="mt-3" label="Level progress" />
        </div>
      </Card>
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {q.isPending && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36" />)}
        {q.data?.badges.map((b) => {
          const at = q.data.owned.get(b.id);
          return (
            <li key={b.id} className={cn('flex gap-4 rounded-2xl border p-5', at ? 'border-gold-200 bg-white shadow-soft' : 'border-dashed border-purple-200 bg-white/50')}>
              <span className={cn('grid size-14 shrink-0 place-items-center rounded-2xl', at ? (b.tier === 'gold' ? 'bg-gold text-purple-900' : b.tier === 'silver' ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-700') : 'bg-ink-100 text-ink-400')}>
                {at ? <DynamicIcon name={b.icon} className="size-7" /> : <Lock className="size-6" />}
              </span>
              <div>
                <p className="font-semibold text-purple-900">{b.name}</p>
                <p className="text-sm text-ink-600">{b.description}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone={b.tier === 'gold' ? 'gold' : b.tier === 'silver' ? 'purple' : 'pink'}>{b.tier}</Badge>
                  {b.points_reward > 0 && <Badge tone="ink">+{b.points_reward} pts</Badge>}
                  {at && <Badge tone="outline">Earned {formatDate(at)}</Badge>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
