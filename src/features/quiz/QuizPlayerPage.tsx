import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookMarked, Check, CloudOff, Flag, Grid3x3, Loader2, Send, Timer, X, Lightbulb, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress, Spinner } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/states';
import { useOnline } from '@/components/layout/PwaPrompts';
import { mediaUrl } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { cn, formatClock } from '@/lib/utils';
import { rpc, type Answer, type Attempt, type Feedback, type Rewards } from '@/features/student/api';
import { AnswerInput } from './AnswerInputs';
import { clearLocal, isAnswered, loadLocal, mergeAnswers, normalizeAnswer, saveLocal, secondsRemaining } from './logic';

type SaveState = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export default function QuizPlayerPage() {
  const { attemptId = '' } = useParams();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ['attempt', attemptId],
    queryFn: () => rpc<Attempt>('get_attempt', { p_attempt_id: attemptId }),
    refetchOnWindowFocus: false, staleTime: Infinity, retry: 1,
  });

  useEffect(() => {
    if (q.data?.status === 'submitted') { clearLocal(attemptId); navigate(`/app/results/${attemptId}`, { replace: true }); }
  }, [q.data?.status, attemptId, navigate]);

  if (q.isPending) return <Spinner label="Loading quiz" className="min-h-[60dvh]" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (q.data.status !== 'in_progress' || !q.data.questions) return <Spinner />;
  return <Player attempt={q.data} />;
}

function Player({ attempt }: { attempt: Attempt }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const online = useOnline();
  const questions = attempt.questions!;
  const quiz = attempt.quiz!;
  const practice = quiz.feedback_mode === 'immediate';

  const local = useMemo(() => loadLocal(attempt.id), [attempt.id]);
  const [answers, setAnswers] = useState<Record<string, Answer | null>>(() => mergeAnswers(attempt.answers ?? {}, local));
  const [feedback, setFeedback] = useState<Record<string, Feedback>>(() =>
    Object.fromEntries(Object.entries(attempt.answers ?? {}).filter(([, v]) => v.locked && v.feedback).map(([k, v]) => [k, v.feedback!])));
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set(local.flagged ?? []));
  const pending = useRef<Set<string>>(new Set(local.pending));
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const [saveState, setSaveState] = useState<SaveState>(local.pending.length ? 'offline' : 'idle');
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((x) => !isAnswered(x, mergeAnswers(attempt.answers ?? {}, local)[x.question_id]))));
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  const current = questions[index];
  const answeredCount = questions.filter((x) => isAnswered(x, answers[x.question_id])).length;
  const unanswered = questions.filter((x) => !isAnswered(x, answers[x.question_id]));

  const persist = useCallback((next: Record<string, Answer | null>, fl = flagged) => {
    saveLocal(attempt.id, { answers: next, pending: [...pending.current], flagged: [...fl] });
  }, [attempt.id, flagged]);

  const sync = useCallback(async (qid: string, value: Answer | null) => {
    if (!navigator.onLine) { setSaveState('offline'); return false; }
    setSaveState('saving');
    try {
      await rpc('save_answer', { p_attempt_id: attempt.id, p_question_id: qid, p_answer: value ?? {} });
      pending.current.delete(qid);
      setSaveState(pending.current.size ? 'saving' : 'saved');
      return true;
    } catch (e) {
      const msg = friendlyError(e);
      if (/reach the server/.test(msg)) setSaveState('offline');
      else { setSaveState('error'); setError(msg); pending.current.delete(qid); }
      return false;
    } finally {
      setAnswers((a) => { persist(a); return a; });
    }
  }, [attempt.id, persist]);

  const flushAll = useCallback(async () => {
    const ids = [...pending.current];
    for (const id of ids) { clearTimeout(timers.current[id]); }
    const results = await Promise.all(ids.map((id) => {
      const qq = questions.find((x) => x.question_id === id);
      return sync(id, qq && answers[id] ? normalizeAnswer(qq, answers[id]!) : null);
    }));
    return results.every(Boolean);
  }, [answers, sync, questions]);

  // Re-sync anything saved offline as soon as we're back online.
  useEffect(() => { if (online && pending.current.size) void flushAll(); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  function change(value: Answer) {
    if (feedback[current.question_id]) return;
    const norm = normalizeAnswer(current, value);
    const next = { ...answers, [current.question_id]: current.type === 'fill_blank' || current.type === 'matching' ? value : norm };
    setAnswers(next);
    pending.current.add(current.question_id);
    persist(next);
    clearTimeout(timers.current[current.question_id]);
    const qid = current.question_id;
    timers.current[qid] = setTimeout(() => void sync(qid, norm), current.type === 'fill_blank' ? 700 : 250);
  }

  async function check() {
    const norm = normalizeAnswer(current, answers[current.question_id] ?? {});
    if (!norm) return;
    setChecking(true); setError(null);
    clearTimeout(timers.current[current.question_id]);
    try {
      const fb = await rpc<Feedback>('check_answer', { p_attempt_id: attempt.id, p_question_id: current.question_id, p_answer: norm });
      pending.current.delete(current.question_id);
      setFeedback((f) => ({ ...f, [current.question_id]: fb }));
      persist(answers);
    } catch (e) { setError(friendlyError(e)); }
    setChecking(false);
  }

  const submit = useCallback(async (auto = false) => {
    if (submittedRef.current) return;
    setError(null);
    if (!navigator.onLine) { setError("You're offline. Your answers are safe on this device — reconnect to submit."); setConfirmOpen(false); return; }
    submittedRef.current = true; setSubmitting(true);
    try {
      await flushAll();
      const res = await rpc<{ rewards?: Rewards }>('submit_attempt', { p_attempt_id: attempt.id });
      clearLocal(attempt.id);
      ['dashboard', 'daily-challenge', 'categories-overview', 'unread', 'me', 'history'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      qc.removeQueries({ queryKey: ['attempt', attempt.id] });
      navigate(`/app/results/${attempt.id}`, { replace: true, state: { rewards: res.rewards, auto } });
    } catch (e) {
      submittedRef.current = false; setSubmitting(false); setConfirmOpen(false);
      setError(friendlyError(e));
    }
  }, [attempt.id, flushAll, navigate, qc]);

  // Timer
  const offset = useMemo(() => (attempt.server_now ? new Date(attempt.server_now).getTime() - Date.now() : 0), [attempt.server_now]);
  const [remaining, setRemaining] = useState(() => secondsRemaining(attempt.expires_at, offset));
  useEffect(() => {
    if (!attempt.expires_at) return;
    const t = setInterval(() => {
      const r = secondsRemaining(attempt.expires_at, offset);
      setRemaining(r);
      if (r !== null && r <= 0) { clearInterval(t); void submit(true); }
    }, 500);
    return () => clearInterval(t);
  }, [attempt.expires_at, offset, submit]);

  // Warn before closing the tab with unsynced answers
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (pending.current.size && !submittedRef.current) { e.preventDefault(); } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  function toggleFlag() {
    const n = new Set(flagged);
    if (n.has(current.question_id)) n.delete(current.question_id); else n.add(current.question_id);
    setFlagged(n); persist(answers, n);
  }

  const fb = feedback[current.question_id];
  const isLast = index === questions.length - 1;
  const canCheck = practice && !fb && isAnswered(current, answers[current.question_id]);
  const img = mediaUrl(current.image_path);
  const audio = mediaUrl(current.audio_path);

  return (
    <div className="mx-auto max-w-3xl">
      {/* Top bar */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link to="/app" className="rounded-xl p-2 text-purple-700 hover:bg-purple-50" aria-label="Leave quiz (your answers are saved)"><X className="size-5" /></Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-ink-500">{quiz.category_name}{attempt.is_daily_challenge ? ' · Daily challenge' : ''}{practice ? ' · Practice' : ''}</p>
          <h1 className="truncate text-lg font-semibold">{quiz.title}</h1>
        </div>
        <SaveIndicator state={online ? saveState : 'offline'} />
        {remaining !== null && (
          <div role="timer" aria-live="off" aria-label={`Time remaining ${formatClock(remaining)}`}
            className={cn('flex items-center gap-1.5 rounded-xl px-3 py-2 font-display text-lg font-bold tabular-nums', remaining < 30 ? 'bg-rose-100 text-rose-700' : 'bg-purple-100 text-purple-800')}>
            <Timer className="size-4" /> {formatClock(remaining)}
          </div>
        )}
      </div>

      <div className="mb-2 flex items-center justify-between text-sm font-semibold text-ink-500">
        <span>Question {index + 1} of {questions.length}</span>
        <button onClick={() => setPaletteOpen(true)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-purple-700 hover:bg-purple-50"><Grid3x3 className="size-4" /> {answeredCount}/{questions.length} answered</button>
      </div>
      <Progress value={((index + 1) / questions.length) * 100} label="Quiz progress" />

      {!online && (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-2xl bg-cream px-4 py-3 text-sm text-purple-900"><CloudOff className="size-4 shrink-0" /> You're offline. Answers are kept on this device and will sync when you reconnect. Submitting needs a connection.</p>
      )}

      {/* Question */}
      <AnimatePresence mode="wait">
        <motion.section key={current.question_id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}
          aria-labelledby="q-prompt" className="mt-6 rounded-3xl border border-purple-100 bg-white p-5 shadow-soft sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <h2 id="q-prompt" className="text-xl font-semibold leading-snug sm:text-2xl">{current.prompt}</h2>
            <button onClick={toggleFlag} aria-pressed={flagged.has(current.question_id)} className={cn('shrink-0 rounded-xl p-2', flagged.has(current.question_id) ? 'bg-gold-100 text-gold-700' : 'text-ink-400 hover:bg-purple-50')} aria-label="Flag this question to review later" title="Flag for review"><Flag className="size-5" /></button>
          </div>
          {current.prompt_arabic && <p lang="ar" className="arabic mt-5 rounded-2xl bg-cream px-5 py-4 text-center text-3xl text-purple-900 sm:text-4xl">{current.prompt_arabic}</p>}
          {img && <img src={img} alt="" loading="lazy" className="mt-5 max-h-72 w-full rounded-2xl object-contain" />}
          {audio && <audio controls src={audio} className="mt-5 w-full" preload="none"><track kind="captions" /></audio>}
          <div className="mt-6">
            <AnswerInput q={current} value={answers[current.question_id]} onChange={change} disabled={!!fb || submitting} feedback={fb} />
          </div>
          {fb && <FeedbackPanel fb={fb} />}
        </motion.section>
      </AnimatePresence>

      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}

      {/* Nav */}
      <div className="sticky bottom-20 z-10 mt-6 flex items-center justify-between gap-3 rounded-2xl bg-mist/90 py-2 backdrop-blur lg:bottom-4">
        <Button variant="outline" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}><ArrowLeft /> <span className="hidden sm:inline">Previous</span></Button>
        {canCheck ? (
          <Button variant="gold" onClick={check} loading={checking}><Lightbulb /> Check answer</Button>
        ) : isLast ? (
          <Button onClick={() => (unanswered.length || flagged.size ? setConfirmOpen(true) : submit())} loading={submitting}><Send /> Submit quiz</Button>
        ) : (
          <Button onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>Next <ArrowRight /></Button>
        )}
      </div>
      {!isLast && <div className="mt-2 text-center"><button className="text-sm font-semibold text-purple-700 hover:underline" onClick={() => setConfirmOpen(true)}>Finish and submit</button></div>}

      {/* Palette */}
      <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <DialogContent title="Jump to a question" description="Gold = answered · Dashed = not answered yet · Flag = marked for review">
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
            {questions.map((x, i) => {
              const done = isAnswered(x, answers[x.question_id]);
              return (
                <button key={x.question_id} onClick={() => { setIndex(i); setPaletteOpen(false); }} aria-label={`Question ${i + 1}${done ? ', answered' : ', not answered'}${flagged.has(x.question_id) ? ', flagged' : ''}`}
                  className={cn('relative grid aspect-square place-items-center rounded-xl text-sm font-bold', done ? 'bg-gold-100 text-gold-700' : 'border-2 border-dashed border-purple-200 text-ink-500', i === index && 'ring-2 ring-royal')}>
                  {i + 1}{flagged.has(x.question_id) && <Flag className="absolute -right-1 -top-1 size-3.5 fill-gold text-gold-600" />}
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Submit confirmation */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent title="Ready to submit?" description={unanswered.length ? `You have ${unanswered.length} unanswered question${unanswered.length > 1 ? 's' : ''}. Unanswered questions count as not correct.` : 'You have answered every question. Well done!'}>
          {unanswered.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {unanswered.map((x) => <button key={x.question_id} onClick={() => { setIndex(questions.indexOf(x)); setConfirmOpen(false); }} className="rounded-lg border-2 border-dashed border-purple-200 px-3 py-1.5 text-sm font-semibold text-purple-700 hover:bg-purple-50">Q{questions.indexOf(x) + 1}</button>)}
            </div>
          )}
          {flagged.size > 0 && <p className="mb-5 text-sm text-ink-500">{flagged.size} question{flagged.size > 1 ? 's are' : ' is'} flagged for review.</p>}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Keep working</Button>
            <Button onClick={() => submit()} loading={submitting}><Send /> Submit now</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FeedbackPanel({ fb }: { fb: Feedback }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} role="status" aria-live="polite"
      className={cn('mt-6 rounded-2xl p-5', fb.is_correct ? 'bg-gold-50 ring-1 ring-gold-200' : 'bg-rose-50 ring-1 ring-rose-200')}>
      <p className="flex items-center gap-2 font-display text-lg font-bold text-purple-900">
        {fb.is_correct ? <><CheckCircle2 className="size-6 text-gold-600" /> Correct, MashaAllah!</> : <><Lightbulb className="size-6 text-rose-500" /> Not quite — let's learn why</>}
      </p>
      {fb.explanation && <p className="mt-2 text-ink-700">{fb.explanation}</p>}
      {fb.reference && <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-500"><BookMarked className="size-4" /> {fb.reference}</p>}
    </motion.div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map = {
    idle: null,
    saving: <><Loader2 className="size-3.5 animate-spin" /> Saving…</>,
    saved: <><Check className="size-3.5" /> Saved</>,
    offline: <><CloudOff className="size-3.5" /> Saved on device</>,
    error: <><X className="size-3.5" /> Not saved</>,
  } as const;
  if (!map[state]) return null;
  return <span aria-live="polite" className={cn('flex items-center gap-1 text-xs font-semibold', state === 'error' ? 'text-rose-600' : state === 'offline' ? 'text-gold-700' : 'text-ink-500')}>{map[state]}</span>;
}
