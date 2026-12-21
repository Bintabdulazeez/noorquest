import { Check, X } from 'lucide-react';
import type { Answer, AttemptQuestion, Feedback } from '@/features/student/api';
import { Checkbox } from '@/components/ui/misc';
import { Input, Select } from '@/components/ui/form';
import { cn, hasArabic } from '@/lib/utils';

const LETTERS = 'ABCDEFGHIJKL';

type Props = { q: AttemptQuestion; value: Answer | null | undefined; onChange: (a: Answer) => void; disabled?: boolean; feedback?: Feedback | null };

export function AnswerInput(props: Props) {
  switch (props.q.type) {
    case 'multiple_choice': return <MultiChoice {...props} />;
    case 'fill_blank': return <FillBlank {...props} />;
    case 'matching': return <Matching {...props} />;
    default: return <SingleChoice {...props} />;
  }
}

function optionState(id: string, selected: boolean, fb?: Feedback | null) {
  if (!fb) return selected ? 'selected' : 'idle';
  const correct = fb.correct.option_ids?.includes(id);
  if (correct) return 'correct';
  if (selected) return 'wrong';
  return 'idle';
}

const optionClass = {
  idle: 'border-purple-100 bg-white hover:border-purple-300 hover:bg-purple-50/50',
  selected: 'border-royal bg-purple-50 shadow-[0_0_0_3px_rgb(48_32_79_/_0.12)]',
  correct: 'border-gold-400 bg-gold-50',
  wrong: 'border-rose-300 bg-rose-50',
};

function OptionLabel({ text, arabic }: { text: string; arabic: boolean }) {
  return (arabic || hasArabic(text)) && !/[A-Za-z]/.test(text)
    ? <span className="arabic flex-1 text-right text-2xl text-purple-900" lang="ar">{text}</span>
    : <span dir="ltr" className="flex-1 text-left font-medium text-purple-900">{text}</span>;
}

function SingleChoice({ q, value, onChange, disabled, feedback }: Props) {
  return (
    <div role="radiogroup" aria-label="Answer options" className={cn('grid gap-3', q.type === 'true_false' ? 'sm:grid-cols-2' : '')}>
      {q.options.map((o, i) => {
        const selected = value?.option_id === o.id;
        const st = optionState(o.id, selected, feedback);
        return (
          <button key={o.id} type="button" role="radio" aria-checked={selected} disabled={disabled}
            onClick={() => onChange({ option_id: o.id })}
            className={cn('flex min-h-14 items-center gap-4 rounded-2xl border-2 px-4 py-3 transition-all disabled:cursor-default', optionClass[st])}>
            <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold', selected || st === 'correct' ? 'bg-royal text-white' : 'bg-purple-50 text-purple-700', st === 'correct' && 'bg-gold text-purple-900', st === 'wrong' && 'bg-rose-400 text-white')}>
              {st === 'correct' ? <Check className="size-4" /> : st === 'wrong' ? <X className="size-4" /> : LETTERS[i]}
            </span>
            <OptionLabel text={o.text} arabic={o.is_arabic} />
          </button>
        );
      })}
    </div>
  );
}

function MultiChoice({ q, value, onChange, disabled, feedback }: Props) {
  const sel = new Set(value?.option_ids ?? []);
  const toggle = (id: string) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); onChange({ option_ids: [...n] }); };
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-medium text-ink-500">Select all that apply</legend>
      {q.options.map((o) => {
        const selected = sel.has(o.id);
        const st = optionState(o.id, selected, feedback);
        return (
          <label key={o.id} className={cn('flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border-2 px-4 py-3 transition-all', optionClass[st], disabled && 'cursor-default')}>
            <Checkbox checked={selected} disabled={disabled} onCheckedChange={() => toggle(o.id)} aria-label={o.text} className="size-6" />
            <OptionLabel text={o.text} arabic={o.is_arabic} />
            {st === 'correct' && <Check className="size-5 text-gold-600" aria-label="correct" />}
            {st === 'wrong' && <X className="size-5 text-rose-500" aria-label="incorrect" />}
          </label>
        );
      })}
    </fieldset>
  );
}

function FillBlank({ value, onChange, disabled, feedback }: Props) {
  return (
    <div>
      <label htmlFor="fill" className="text-sm font-medium text-ink-500">Type your answer</label>
      <Input id="fill" dir="auto" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={200} disabled={disabled}
        value={value?.text ?? ''} onChange={(e) => onChange({ text: e.target.value })}
        className={cn('mt-2 h-14 text-lg', feedback && (feedback.is_correct ? 'border-gold-400 bg-gold-50' : 'border-rose-300 bg-rose-50'))} placeholder="Your answer…" />
      {feedback && !feedback.is_correct && feedback.correct.accepted_answers && (
        <p className="mt-2 text-sm text-ink-600">Accepted answer: <strong dir="auto">{feedback.correct.accepted_answers[0]}</strong></p>
      )}
    </div>
  );
}

function Matching({ q, value, onChange, disabled, feedback }: Props) {
  const pairs = value?.pairs ?? {};
  const used = new Set(Object.values(pairs));
  const correctFor = (id: string) => feedback?.correct.pairs?.find((p) => p.id === id)?.match_text;
  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium text-ink-500">Choose the matching answer for each item</p>
      {q.match_left.map((l) => {
        const chosen = pairs[l.id] ?? '';
        const right = correctFor(l.id);
        const st = !feedback ? (chosen ? 'selected' : 'idle') : right === chosen ? 'correct' : 'wrong';
        return (
          <div key={l.id} className={cn('grid items-center gap-3 rounded-2xl border-2 p-3 sm:grid-cols-[1fr_1.2fr]', optionClass[st])}>
            <span className={cn('font-semibold text-purple-900', l.is_arabic && 'arabic text-2xl')} lang={l.is_arabic ? 'ar' : undefined}>{l.text}</span>
            <div>
              <Select aria-label={`Match for ${l.text}`} value={chosen} disabled={disabled} onChange={(e) => onChange({ pairs: { ...pairs, [l.id]: e.target.value } })}>
                <option value="">Choose…</option>
                {q.match_choices.map((c) => <option key={c} value={c}>{c}{used.has(c) && c !== chosen ? ' (used)' : ''}</option>)}
              </Select>
              {feedback && right !== chosen && <p className="mt-1 text-xs text-ink-600">Correct: <strong>{right}</strong></p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
