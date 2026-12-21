import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, CalendarCheck, CheckCircle2, Flame, Lock, Target, Trophy, Star, BookOpenCheck, Percent } from 'lucide-react';
import { Avatar, DynamicIcon, accentOf } from '@/components/brand/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress, Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { PausedBanner } from '@/features/auth/guards';
import { levelProgress, levelTitle } from '@/lib/levels';
import { cn, formatDate, relativeTime } from '@/lib/utils';
import { useDailyChallenge, useDashboard } from './api';
import { DifficultyBadge, QuizTile, ScoreRing } from './shared';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  const dash = useDashboard();
  const daily = useDailyChallenge();

  if (dash.isPending) return <DashboardSkeleton />;
  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => dash.refetch()} />;
  const d = dash.data;
  const lp = levelProgress(d.total_points);
  const goalPct = Math.min(100, Math.round((d.weekly_goal.completed / d.weekly_goal.target) * 100));

  return (
    <div className="space-y-6">
      <PausedBanner />
      {/* Welcome */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl bg-royal p-6 text-white sm:p-8">
        <div className="absolute inset-0 pattern-stars" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar name={d.profile.avatar} size="xl" className="ring-4 ring-gold/40" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-purple-200">{greeting()}, as-salamu ʿalaykum</p>
            <h1 className="mt-1 text-3xl font-bold text-white sm:text-4xl">{d.profile.display_name}</h1>
            <p className="mt-1 text-sm text-purple-200">Level {lp.level} · {levelTitle(lp.level)}{d.profile.age_group ? ` · ${d.profile.age_group.name}` : ''}</p>
            <div className="mt-4 max-w-md">
              <div className="mb-1.5 flex justify-between text-xs text-purple-200"><span>{d.total_points} points</span><span>{lp.toNext} to level {lp.level + 1}</span></div>
              <Progress value={lp.pct} label="Progress to next level" className="bg-white/15" indicatorClassName="from-gold-300 to-gold" />
            </div>
          </div>
          <Button asChild variant="gold" size="lg" className="w-full sm:w-auto"><Link to="/app/categories">Start a quiz <ArrowRight /></Link></Button>
        </div>
      </motion.section>

      {/* Stats */}
      <section aria-label="Your stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={Trophy} label="Total points" value={d.total_points.toLocaleString()} tone="gold" />
        <Stat icon={BookOpenCheck} label="Quizzes completed" value={d.quizzes_completed} sub={`${d.attempts_total} attempts`} tone="purple" />
        <Stat icon={Percent} label="Average score" value={d.average_score != null ? `${Math.round(d.average_score)}%` : '—'} tone="pink" />
        <Stat icon={Flame} label="Learning streak" value={`${d.streak} ${d.streak === 1 ? 'day' : 'days'}`} sub={d.longest_streak ? `Best: ${d.longest_streak} ${d.longest_streak === 1 ? 'day' : 'days'}` : 'Learn today to start one!'} tone="gold" />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Daily challenge */}
        <Card className="overflow-hidden lg:col-span-2">
          <div className="flex flex-col gap-5 bg-gradient-to-br from-cream to-white p-6 sm:flex-row sm:items-center">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gold text-purple-900 shadow-soft"><CalendarCheck className="size-8" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-600">Today's challenge</p>
              {daily.isPending ? <Skeleton className="mt-2 h-6 w-48" /> : daily.data ? (
                <>
                  <h2 className="mt-1 text-xl font-semibold">{daily.data.quiz.title}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-500"><span>{daily.data.quiz.category_name}</span><DifficultyBadge d={daily.data.quiz.difficulty} /><span>+{daily.data.bonus_points} bonus points</span></div>
                </>
              ) : <p className="mt-1 text-ink-500">No challenge is available today. Check back tomorrow!</p>}
            </div>
            {daily.data && (daily.data.completed
              ? <span className="inline-flex items-center gap-2 rounded-xl bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-800"><CheckCircle2 className="size-5 text-gold-500" /> Completed today</span>
              : <Button asChild><Link to={`/app/quiz/${daily.data.quiz.id}?challenge=${daily.data.id}`}>Take challenge</Link></Button>)}
          </div>
        </Card>

        {/* Weekly goal */}
        <Card>
          <CardContent className="flex items-center gap-5 p-6">
            <ScoreRing pct={goalPct} size={96} stroke={10}><span className="font-display text-xl font-bold text-purple-900">{d.weekly_goal.completed}/{d.weekly_goal.target}</span></ScoreRing>
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-500"><Target className="size-3.5" /> Weekly goal</p>
              <p className="mt-1 font-semibold text-purple-900">{goalPct >= 100 ? 'Goal reached, MashaAllah!' : `Complete ${d.weekly_goal.target} quizzes this week`}</p>
              <p className="text-sm text-ink-500">+{d.weekly_goal.bonus_points} bonus points</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recommended */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Recommended for you</CardTitle><Link to="/app/categories" className="text-sm font-semibold text-purple-700 hover:underline">See all</Link></CardHeader>
          <CardContent>
            {d.recommended.length ? <div className="grid gap-3 sm:grid-cols-2">{d.recommended.map((q) => <QuizTile key={q.id} q={q} />)}</div>
              : <EmptyState icon={Star} title="You've passed everything for your level!" body="Try a higher difficulty in any category." />}
          </CardContent>
        </Card>

        {/* Badges */}
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Badges</CardTitle><Link to="/app/achievements" className="text-sm font-semibold text-purple-700 hover:underline">{d.badges.length}/{d.badges_available}</Link></CardHeader>
          <CardContent>
            {d.badges.length ? (
              <ul className="grid grid-cols-3 gap-3">
                {d.badges.slice(0, 6).map((b) => (
                  <li key={b.slug} className="flex flex-col items-center gap-1.5 text-center" title={b.name}>
                    <span className={cn('grid size-14 place-items-center rounded-2xl', b.tier === 'gold' ? 'bg-gold text-purple-900' : b.tier === 'silver' ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-700')}><DynamicIcon name={b.icon} className="size-6" /></span>
                    <span className="text-xs font-semibold leading-tight text-ink-700">{b.name}</span>
                  </li>
                ))}
              </ul>
            ) : <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-ink-500"><Lock className="size-8 text-purple-200" /> Complete your first quiz to earn a badge.</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Progress chart */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Your scores (last 30 days)</CardTitle></CardHeader>
          <CardContent>
            {d.trend.length ? (
              <div className="h-56" role="img" aria-label={`Average score over ${d.trend.length} days of activity`}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={d.trend.map((t) => ({ ...t, label: formatDate(t.date) }))} margin={{ left: -20, right: 8, top: 8 }}>
                    <defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6B5496" stopOpacity={0.35} /><stop offset="1" stopColor="#6B5496" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#EAE4F4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(v) => [`${v}%`, 'Average']} contentStyle={{ borderRadius: 12, border: '1px solid #EAE4F4' }} />
                    <Area type="monotone" dataKey="average" stroke="#30204F" strokeWidth={2.5} fill="url(#trendFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState title="No scores yet" body="Your progress chart will appear after your first quiz." />}
          </CardContent>
        </Card>

        {/* Recent history */}
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Recent quizzes</CardTitle><Link to="/app/history" className="text-sm font-semibold text-purple-700 hover:underline">History</Link></CardHeader>
          <CardContent>
            {d.recent.length ? (
              <ul className="divide-y divide-purple-50">
                {d.recent.map((r) => (
                  <li key={r.attempt_id}>
                    <Link to={`/app/results/${r.attempt_id}`} className="flex items-center gap-3 py-3 hover:bg-mist">
                      <DynamicIcon name={r.icon} className="size-5 shrink-0 text-purple-500" />
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-purple-900">{r.title}</p><p className="text-xs text-ink-500">{relativeTime(r.created_at)} · +{r.points_earned} pts</p></div>
                      <span className={cn('rounded-lg px-2 py-1 text-sm font-bold', r.passed ? 'bg-gold-100 text-gold-700' : 'bg-rose-50 text-rose-600')}>{Math.round(r.percentage)}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="py-6 text-center text-sm text-ink-500">No quizzes yet — your history will show here.</p>}
          </CardContent>
        </Card>
      </div>

      {/* Category progress */}
      <Card>
        <CardHeader><CardTitle>Overall learning progress</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {d.category_progress.map((c) => {
            const pct = c.total ? Math.round((c.completed / c.total) * 100) : 0;
            const a = accentOf(c.accent);
            return (
              <Link key={c.slug} to={`/app/categories/${c.slug}`} className="flex items-center gap-4 rounded-2xl border border-purple-50 p-4 hover:border-purple-200">
                <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', a.soft)}><DynamicIcon name={c.icon} className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between text-sm"><span className="font-semibold text-purple-900">{c.name}</span><span className="text-ink-500">{c.completed}/{c.total}</span></div>
                  <Progress value={pct} className="mt-2 h-2" label={`${c.name} progress`} />
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub, tone }: { icon: typeof Trophy; label: string; value: React.ReactNode; sub?: string; tone: 'gold' | 'purple' | 'pink' }) {
  const tones = { gold: 'bg-gold-100 text-gold-700', purple: 'bg-purple-100 text-purple-700', pink: 'bg-rose-100 text-rose-600' };
  return (
    <Card className="p-5">
      <span className={cn('grid size-10 place-items-center rounded-xl', tones[tone])}><Icon className="size-5" /></span>
      <p className="mt-3 font-display text-2xl font-bold text-purple-900">{value}</p>
      <p className="text-sm text-ink-500">{label}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-400">{sub}</p>}
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <Skeleton className="h-44" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
      <div className="grid gap-6 lg:grid-cols-3"><Skeleton className="h-36 lg:col-span-2" /><Skeleton className="h-36" /></div>
    </div>
  );
}
