import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookMarked, CalendarCheck, Clock, Info, ListChecks, Play, RotateCcw, Target, Timer, Zap } from 'lucide-react';
import { DynamicIcon, accentOf } from '@/components/brand/icons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAuth } from '@/features/auth/AuthProvider';
import { friendlyError } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { rpc, useQuizDetails } from './api';
import { DifficultyBadge } from './shared';

export default function QuizIntroPage() {
  const { quizId = '' } = useParams();
  const [params] = useSearchParams();
  const challengeId = params.get('challenge');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { profile } = useAuth();
  const q = useQuizDetails(quizId);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setStarting(true); setError(null);
    try {
      const id = await rpc<string>('start_attempt', { p_quiz_id: quizId, p_daily_challenge_id: challengeId });
      qc.invalidateQueries({ queryKey: ['quiz', quizId] });
      navigate(`/app/play/${id}`);
    } catch (e) { setError(friendlyError(e)); setStarting(false); }
  }

  if (q.isPending) return <Skeleton className="mx-auto h-[28rem] max-w-2xl" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <EmptyState title="Quiz not found" body="It may have been unpublished." action={<Link to="/app/categories" className="font-semibold text-purple-700 underline">Browse categories</Link>} />;
  const { quiz, category } = q.data;
  const a = accentOf(category.accent);
  const paused = profile?.status === 'paused';

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={`/app/categories/${category.slug}`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-purple-700 hover:underline"><ArrowLeft className="size-4" /> {category.name}</Link>
      <Card className="overflow-hidden">
        <div className={cn('relative p-7', a.bg, a.text)}>
          <div className="absolute inset-0 pattern-stars opacity-60" aria-hidden />
          <div className="relative">
            <span className="grid size-14 place-items-center rounded-2xl bg-white/20"><DynamicIcon name={category.icon} className="size-7" /></span>
            {challengeId && <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold"><CalendarCheck className="size-3.5" /> Daily challenge</p>}
            <h1 className={cn('mt-3 text-3xl font-bold', a.text)}>{quiz.title}</h1>
            <p className="mt-2 opacity-90">{quiz.description}</p>
          </div>
        </div>
        <div className="p-7">
          <div className="flex flex-wrap gap-2">
            <DifficultyBadge d={quiz.difficulty} />
            {quiz.mode === 'practice' && <Badge tone="pink"><Zap /> Practice mode</Badge>}
            {q.data.age_groups.map((g) => <Badge key={g.id} tone="ink">{g.name}</Badge>)}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fact icon={ListChecks} label="Questions" value={q.data.question_count} />
            <Fact icon={quiz.time_limit_seconds ? Timer : Clock} label={quiz.time_limit_seconds ? 'Time limit' : 'About'} value={quiz.time_limit_seconds ? `${Math.round(quiz.time_limit_seconds / 60)} min` : `${quiz.estimated_minutes} min`} />
            <Fact icon={Target} label="Pass mark" value={`${quiz.passing_score}%`} />
            <Fact icon={RotateCcw} label="Attempts" value={quiz.max_attempts ? `${q.data.attempts_used}/${quiz.max_attempts}` : q.data.attempts_used} />
          </dl>
          <ul className="mt-6 space-y-2 rounded-2xl bg-mist p-4 text-sm text-ink-600">
            <li className="flex gap-2"><Info className="mt-0.5 size-4 shrink-0 text-purple-500" /> {quiz.mode === 'practice' ? 'You will see whether each answer is right as soon as you check it.' : 'Answer at your own pace. You can move between questions and change answers until you submit.'}</li>
            <li className="flex gap-2"><Info className="mt-0.5 size-4 shrink-0 text-purple-500" /> Your answers are saved as you go, so you can come back if you get interrupted.</li>
            {quiz.time_limit_seconds && <li className="flex gap-2"><Timer className="mt-0.5 size-4 shrink-0 text-purple-500" /> The quiz submits automatically when the timer ends.</li>}
            {quiz.scholarly_approach && <li className="flex gap-2"><BookMarked className="mt-0.5 size-4 shrink-0 text-purple-500" /> Approach: {quiz.scholarly_approach}</li>}
          </ul>
          {q.data.best_percentage != null && <p className="mt-4 text-sm text-ink-500">Your best so far: <strong className="text-purple-900">{Math.round(q.data.best_percentage)}%</strong>{q.data.last_attempt_id && <> · <Link className="font-semibold text-purple-700 underline" to={`/app/results/${q.data.last_attempt_id}`}>see last result</Link></>}</p>}
          {(error || q.data.blocked_reason || paused) && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{paused ? 'Learning is paused on this account by a parent.' : error ?? q.data.blocked_reason}</p>}
          <Button size="lg" className="mt-6 w-full" onClick={start} loading={starting} disabled={!q.data.can_start || paused}>
            <Play /> {q.data.open_attempt_id ? 'Resume quiz' : q.data.attempts_used ? 'Start again' : 'Start quiz'}
          </Button>
        </div>
      </Card>
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-purple-100 p-3 text-center">
      <Icon className="mx-auto size-5 text-purple-500" />
      <dd className="mt-1 font-display text-lg font-bold text-purple-900">{value}</dd>
      <dt className="text-xs text-ink-500">{label}</dt>
    </div>
  );
}
