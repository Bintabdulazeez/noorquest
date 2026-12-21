import { useState } from 'react';
import type { Answer, AttemptQuestion, Feedback } from '@/features/student/api';
import { AnswerInput } from '@/features/quiz/AnswerInputs';
import { Button } from '@/components/ui/button';
import { mediaUrl } from '@/lib/supabase';
import { QUESTION_TYPE_LABELS } from '@/lib/utils';
import { Badge } from '@/components/ui/misc';

export type AdminOption = { id?: string; text: string; is_correct: boolean; is_arabic: boolean; match_text?: string | null };
export type AdminQuestionLike = { type: AttemptQuestion['type']; prompt: string; prompt_arabic?: string | null; explanation?: string; reference?: string | null; image_path?: string | null; audio_path?: string | null; options: AdminOption[] };

/** Build the learner-facing view of a question (and its answer key) for previewing. */
export function toLearnerView(q: AdminQuestionLike): { view: AttemptQuestion; feedback: Feedback } {
  const opts = q.options.map((o, i) => ({ ...o, id: o.id ?? `opt-${i}` }));
  const isMatching = q.type === 'matching';
  const view: AttemptQuestion = {
    position: 1, question_id: 'preview', type: q.type, prompt: q.prompt, prompt_arabic: q.prompt_arabic ?? null,
    image_path: q.image_path ?? null, audio_path: q.audio_path ?? null,
    options: isMatching || q.type === 'fill_blank' ? [] : opts.map(({ id, text, is_arabic }) => ({ id, text, is_arabic })),
    match_left: isMatching ? opts.map(({ id, text, is_arabic }) => ({ id, text, is_arabic })) : [],
    match_choices: isMatching ? opts.map((o) => o.match_text ?? '').filter(Boolean) : [],
  };
  const feedback: Feedback = {
    is_correct: true,
    correct: {
      option_ids: opts.filter((o) => o.is_correct).map((o) => o.id),
      accepted_answers: q.type === 'fill_blank' ? opts.map((o) => o.text) : undefined,
      pairs: isMatching ? opts.map((o) => ({ id: o.id, text: o.text, match_text: o.match_text ?? '' })) : undefined,
    },
    explanation: q.explanation ?? null, reference: q.reference ?? null,
  };
  return { view, feedback };
}

export function QuestionPreview({ q }: { q: AdminQuestionLike }) {
  const { view, feedback } = toLearnerView(q);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [showKey, setShowKey] = useState(false);
  return (
    <div className="rounded-3xl border border-purple-100 bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-2"><Badge tone="outline">{QUESTION_TYPE_LABELS[q.type]}</Badge>
        <Button size="sm" variant="soft" onClick={() => setShowKey((s) => !s)}>{showKey ? 'Hide answer key' : 'Show answer key'}</Button></div>
      <p className="font-display text-lg font-semibold text-purple-900">{q.prompt || <span className="text-ink-400">Question prompt…</span>}</p>
      {q.prompt_arabic && <p className="arabic mt-3 text-2xl text-purple-900" lang="ar">{q.prompt_arabic}</p>}
      {q.image_path && <img src={mediaUrl(q.image_path)!} alt="" className="mt-3 max-h-48 rounded-2xl" />}
      {q.audio_path && <audio controls src={mediaUrl(q.audio_path)!} className="mt-3 w-full" />}
      <div className="mt-4"><AnswerInput q={view} value={answer} onChange={setAnswer} feedback={showKey ? feedback : null} disabled={showKey} /></div>
      {showKey && (
        <div className="mt-4 rounded-2xl bg-mist p-4 text-sm">
          {q.type === 'fill_blank' && <p><strong>Accepted answers:</strong> {q.options.map((o) => o.text).join(', ')}</p>}
          {q.explanation && <p className="mt-1"><strong>Explanation:</strong> {q.explanation}</p>}
          {q.reference && <p className="mt-1"><strong>Reference:</strong> {q.reference}</p>}
        </div>
      )}
    </div>
  );
}
