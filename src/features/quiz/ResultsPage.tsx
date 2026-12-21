import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Award, BookMarked, Check, CheckCircle2, Circle, Clock, Compass, LayoutDashboard, ListChecks, MinusCircle, RotateCcw, Sparkles, Star, Timer, TrendingUp, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, Skeleton, Tabs, TabsList, TabsTrigger } from '@/components/ui/misc';
import { ErrorState } from '@/components/ui/states';
import { DynamicIcon } from '@/components/brand/icons';
import { useAuth } from '@/features/auth/AuthProvider';
import { friendlyError } from '@/lib/errors';
import { levelTitle } from '@/lib/levels';
import { cn, encouragement, formatDuration, hasArabic } from '@/lib/utils';
import { rpc, useReview, type Review, type Rewards } from '@/features/student/api';
import { ScoreRing } from '@/features/student/shared';

export default function ResultsPage({ readOnly = false }: { readOnly?: boolean }) {
  const { attemptId = '' } = useParams();
  const loc = useLocation() as { state?: { rewards?: Rewards; auto?: boolean } };
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { session } = useAuth();
  const q = useReview(attemptId);
  const [filter, setFilter] = useState<'all' | 'incorrect' | 'unanswered'>('all');
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const rewards = (loc.state?.rewards ?? (q.data?.rewards && 'points_earned' in q.data.rewards ? q.data.rewards : null)) as Rewards | null;
  const shown = useMemo(() => q.data?.questions.filter((x) => filter === 'all' || x.status === filter) ?? [], [q.data, filter]);

  if (q.isPending) return <div className="mx-auto max-w-3xl space-y-4"><Skeleton className="h-72" /><Skeleton className="h-40" /></div>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data.result;
  const pct = Number(r.percentage);
  const msg = encouragement(pct);

  async function retry() {
    setRetrying(true); setRetryError(null);
    try {
      const id = await rpc<string>('start_attempt', { p_quiz_id: q.data!.quiz_id });
      qc.invalidateQueries({ queryKey: ['quiz', q.data!.quiz_id] });
      navigate(`/app/play/${id}`);
    } catch (e) { setRetryError(friendlyError(e)); setRetrying(false); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {loc.state?.auto && <p role="status" className="flex items-center gap-2 rounded-2xl bg-cream px-4 py-3 text-sm text-purple-900"><Timer className="size-4" /> Time was up, so your quiz was submitted automatically with the answers you had saved.</p>}

      {/* Score hero */}
      <motion.section initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="relative overflow-hidden rounded-3xl bg-white p-6 text-center shadow-lift sm:p-10">
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-cream to-transparent" aria-hidden />
        <div className="relative">
          <p className="text-sm font-semibold text-ink-500">{q.data.quiz.category_name} · {q.data.quiz.title}</p>
          <div className="mt-6"><ScoreRing pct={pct} size={168} stroke={14}><div><p className="font-display text-4xl font-bold text-purple-900">{Math.round(pct)}%</p><p className="text-xs font-semibold text-ink-500">{r.correct_count} of {r.total_questions}</p></div></ScoreRing></div>
          <h1 className="mt-6 text-2xl font-bold sm:text-3xl">{msg.title}</h1>
          <p className="mx-auto mt-2 max-w-md text-ink-600">{msg.body}</p>
          <div className="mt-4 flex justify-center">
            {r.passed ? <Badge tone="gold" className="px-3 py-1 text-sm"><CheckCircle2 /> Passed</Badge> : <Badge tone="pink" className="px-3 py-1 text-sm"><TrendingUp /> Keep practising — pass mark {q.data.quiz.passing_score}%</Badge>}
          </div>
        </div>
      </motion.section>

      {/* Stats */}
      <section aria-label="Result details" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat icon={CheckCircle2} label="Correct" value={r.correct_count} tone="text-gold-600" />
        <Stat icon={XCircle} label="Not quite" value={r.incorrect_count} tone="text-rose-500" />
        <Stat icon={MinusCircle} label="Unanswered" value={r.unanswered_count} tone="text-ink-400" />
        <Stat icon={Clock} label="Time taken" value={formatDuration(r.time_taken_seconds)} tone="text-purple-500" />
        <Stat icon={Star} label="Points earned" value={`+${r.points_earned}`} tone="text-gold-600" />
        <Stat icon={ListChecks} label="Attempt" value={`#${q.data.attempt_number}`} tone="text-purple-500" />
      </section>

      {/* Rewards */}
      {rewards && (rewards.new_badges.length > 0 || rewards.level_after > rewards.level_before || rewards.breakdown.length > 0) && (
        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-gold-500" /> Rewards</h2>
          {rewards.level_after > rewards.level_before && (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-4 flex items-center gap-4 rounded-2xl bg-royal p-4 text-white">
              <span className="grid size-12 place-items-center rounded-xl bg-gold font-display text-xl font-bold text-purple-900">{rewards.level_after}</span>
              <div><p className="font-semibold">Level up!</p><p className="text-sm text-purple-200">You are now a {levelTitle(rewards.level_after)}.</p></div>
            </motion.div>
          )}
          {rewards.new_badges.length > 0 && (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {rewards.new_badges.map((b, i) => (
                <motion.li key={b.slug} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.15 }} className="flex items-center gap-3 rounded-2xl bg-gold-50 p-4 ring-1 ring-gold-200">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold text-purple-900"><DynamicIcon name={b.icon} className="size-6" /></span>
                  <div><p className="flex items-center gap-1.5 font-semibold text-purple-900"><Award className="size-4" /> {b.name}</p><p className="text-sm text-ink-600">{b.description}</p></div>
                </motion.li>
              ))}
            </ul>
          )}
          {rewards.breakdown.length > 0 && (
            <ul className="mt-4 divide-y divide-purple-50 text-sm">
              {rewards.breakdown.map((b) => <li key={b.label} className="flex justify-between py-2"><span className="text-ink-600">{b.label}</span><span className="font-semibold text-purple-900">+{b.points}</span></li>)}
            </ul>
          )}
          {rewards.breakdown.length === 0 && <p className="mt-3 text-sm text-ink-500">No new points this time — points come from improving on your best score. Keep going!</p>}
        </Card>
      )}

      {/* Actions */}
      {!readOnly && session && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Button onClick={retry} loading={retrying} variant="primary"><RotateCcw /> Try again</Button>
          <Button variant="outline" onClick={() => document.getElementById('corrections')?.scrollIntoView({ behavior: 'smooth' })}><ListChecks /> Corrections</Button>
          <Button asChild variant="outline"><Link to="/app"><LayoutDashboard /> Dashboard</Link></Button>
          <Button asChild variant="outline"><Link to="/app/categories"><Compass /> Explore</Link></Button>
        </div>
      )}
      {retryError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{retryError}</p>}

      {/* Corrections */}
      <section id="corrections" className="scroll-mt-20">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Review your answers</h2>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <TabsList>
              <TabsTrigger value="all">All ({q.data.questions.length})</TabsTrigger>
              <TabsTrigger value="incorrect">To learn ({r.incorrect_count})</TabsTrigger>
              <TabsTrigger value="unanswered">Skipped ({r.unanswered_count})</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {shown.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-ink-500">Nothing here — MashaAllah!</p>}
        <ol className="space-y-4">
          {shown.map((x) => <ReviewItem key={x.question_id} x={x} />)}
        </ol>
        {q.data.quiz.scholarly_approach && <p className="mt-4 flex items-center gap-2 text-sm text-ink-500"><BookMarked className="size-4" /> Approach used in this quiz: {q.data.quiz.scholarly_approach}</p>}
      </section>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Clock; label: string; value: React.ReactNode; tone: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <Icon className={cn('size-6 shrink-0', tone)} />
      <div><p className="font-display text-xl font-bold text-purple-900">{value}</p><p className="text-xs text-ink-500">{label}</p></div>
    </Card>
  );
}

type RQ = Review['questions'][number];
function ReviewItem({ x }: { x: RQ }) {
  const status = {
    correct: { label: 'Correct', cls: 'bg-gold-100 text-gold-700', icon: Check },
    incorrect: { label: 'Not quite', cls: 'bg-rose-100 text-rose-700', icon: X },
    unanswered: { label: 'Not answered', cls: 'bg-ink-100 text-ink-600', icon: Circle },
  }[x.status];
  return (
    <li className="rounded-3xl border border-purple-100 bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-purple-900"><span className="mr-2 text-ink-400">Q{x.position}.</span>{x.prompt}</p>
        <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold', status.cls)}><status.icon className="size-3.5" /> {status.label}</span>
      </div>
      {x.prompt_arabic && <p lang="ar" className="arabic mt-3 text-center text-2xl text-purple-900">{x.prompt_arabic}</p>}
      <div className="mt-4"><AnswerReview x={x} /></div>
      {(x.explanation || x.reference) && (
        <div className="mt-4 rounded-2xl bg-mist p-4 text-sm">
          {x.explanation && <p className="text-ink-700">{x.explanation}</p>}
          {x.reference && <p className="mt-2 flex items-center gap-1.5 text-ink-500"><BookMarked className="size-4 shrink-0" aria-hidden /> <span><span className="font-semibold">Source:</span> {x.reference}</span></p>}
        </div>
      )}
    </li>
  );
}

function Txt({ t }: { t: string }) {
  return hasArabic(t) && !/[A-Za-z]/.test(t) ? <span lang="ar" className="arabic text-xl">{t}</span> : <span>{t}</span>;
}

function AnswerReview({ x }: { x: RQ }) {
  if (x.type === 'fill_blank') {
    return (
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-purple-100 p-3"><dt className="text-xs font-semibold text-ink-500">Your answer</dt><dd dir="auto" className="mt-1 font-medium">{x.your_answer?.text || '—'}</dd></div>
        <div className="rounded-xl bg-gold-50 p-3"><dt className="text-xs font-semibold text-gold-700">Correct answer</dt><dd dir="auto" className="mt-1 font-medium">{x.correct.accepted_answers?.[0]}</dd></div>
      </dl>
    );
  }
  if (x.type === 'matching') {
    return (
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-ink-500"><th className="pb-2 font-semibold">Item</th><th className="pb-2 font-semibold">Your match</th><th className="pb-2 font-semibold">Correct match</th></tr></thead>
        <tbody>
          {x.options.map((o) => {
            const mine = x.your_answer?.pairs?.[o.id];
            const ok = mine === o.match_text;
            return (
              <tr key={o.id} className="border-t border-purple-50">
                <td className="py-2 pr-2 font-medium"><Txt t={o.text} /></td>
                <td className={cn('py-2 pr-2', ok ? 'text-gold-700' : 'text-rose-600')}>{mine ?? '—'} {mine && (ok ? <Check className="inline size-3.5" /> : <X className="inline size-3.5" />)}</td>
                <td className="py-2 font-semibold text-purple-900">{o.match_text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
  const chosen = new Set(x.your_answer?.option_ids ?? (x.your_answer?.option_id ? [x.your_answer.option_id] : []));
  return (
    <ul className="grid gap-2">
      {x.options.map((o) => {
        const mine = chosen.has(o.id);
        return (
          <li key={o.id} className={cn('flex items-center gap-3 rounded-xl border-2 px-3 py-2 text-sm', o.is_correct ? 'border-gold-300 bg-gold-50' : mine ? 'border-rose-200 bg-rose-50' : 'border-transparent bg-mist')}>
            {o.is_correct ? <CheckCircle2 className="size-4 shrink-0 text-gold-600" aria-label="Correct answer" /> : mine ? <XCircle className="size-4 shrink-0 text-rose-500" aria-label="Your answer" /> : <Circle className="size-4 shrink-0 text-ink-300" aria-hidden />}
            <span className="flex-1"><Txt t={o.text} /></span>
            {mine && <span className="text-xs font-semibold text-ink-500">Your answer</span>}
          </li>
        );
      })}
    </ul>
  );
}
