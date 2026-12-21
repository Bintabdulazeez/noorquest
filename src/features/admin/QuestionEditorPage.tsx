import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, CheckCircle2, ImagePlus, Music, Plus, Trash2, Undo2 } from 'lucide-react';
import { friendlyError } from '@/lib/errors';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Checkbox, Skeleton } from '@/components/ui/misc';
import { ErrorState } from '@/components/ui/states';
import { useAuth } from '@/features/auth/AuthProvider';
import { rpc } from '@/features/student/api';
import type { AttemptQuestion } from '@/features/student/api';
import { cn, DIFFICULTIES, difficultyLabel, formatDate, hasArabic, QUESTION_TYPE_LABELS } from '@/lib/utils';
import { StatusBadge, uploadMedia, useAdminCategories } from './shared';
import { QuestionPreview, type AdminOption } from './QuestionPreview';

type QType = AttemptQuestion['type'];
type Form = { id?: string; category_id: string; subcategory_id: string; type: QType; prompt: string; prompt_arabic: string; explanation: string; reference: string; difficulty: string; image_path: string | null; audio_path: string | null; options: AdminOption[] };
type Loaded = Form & { status: string; review_notes: string | null; reviewed_at: string | null; problems: string[]; quizzes: { id: string; title: string }[] };

const opt = (text = '', is_correct = false): AdminOption => ({ text, is_correct, is_arabic: false, match_text: '' });
function defaultOptions(t: QType): AdminOption[] {
  if (t === 'true_false') return [opt('True', true), opt('False')];
  if (t === 'fill_blank') return [opt('', true)];
  if (t === 'matching') return [opt(), opt(), opt()];
  return [opt('', true), opt(), opt()];
}

export default function QuestionEditorPage() {
  const { questionId } = useParams();
  const isNew = !questionId || questionId === 'new';
  const { isAdmin } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const cats = useAdminCategories();
  const [f, setF] = useState<Form | null>(isNew ? { category_id: '', subcategory_id: '', type: 'single_choice', prompt: '', prompt_arabic: '', explanation: '', reference: '', difficulty: 'beginner', image_path: null, audio_path: null, options: defaultOptions('single_choice') } : null);
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const loaded = useQuery({ queryKey: ['admin', 'question', questionId], enabled: !isNew, queryFn: () => rpc<Loaded>('admin_get_question', { p_question: questionId }) });
  useEffect(() => {
    const d = loaded.data;
    // Initialise once per question so a background refetch never overwrites unsaved edits.
    if (!d || f?.id === d.id) return;
    setF({ id: d.id, category_id: d.category_id, subcategory_id: d.subcategory_id ?? '', type: d.type, prompt: d.prompt, prompt_arabic: d.prompt_arabic ?? '', explanation: d.explanation, reference: d.reference ?? '', difficulty: d.difficulty, image_path: d.image_path, audio_path: d.audio_path,
      options: d.options.map((o) => ({ id: o.id, text: o.text, is_correct: o.is_correct, is_arabic: o.is_arabic, match_text: o.match_text ?? '' })) });
  }, [loaded.data, f?.id]);
  useEffect(() => { if (isNew && f && !f.category_id && cats.data?.[0]) setF({ ...f, category_id: cats.data[0].id }); }, [cats.data, isNew, f]);

  const save = useMutation({
    mutationFn: (status: 'draft' | 'under_review' | 'approved') => rpc<string>('admin_save_question', { p_payload: {
      ...f, id: f!.id ?? null, status, subcategory_id: f!.subcategory_id || null,
      options: f!.options.map((o) => ({ text: o.text.trim(), is_correct: o.is_correct, is_arabic: o.is_arabic || (hasArabic(o.text) && !/[A-Za-z]/.test(o.text)), match_text: o.match_text?.trim() || null })),
    } }),
    onSuccess: (id, status) => {
      toast.success(status === 'draft' ? 'Saved as draft' : status === 'under_review' ? 'Submitted for review' : 'Saved and approved');
      qc.invalidateQueries({ queryKey: ['admin'] });
      if (isNew) nav(`/admin/questions/${id}`, { replace: true });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const review = useMutation({
    mutationFn: (status: string) => rpc('admin_set_question_status', { p_question: questionId, p_status: status, p_notes: notes || null }),
    onSuccess: () => { toast.success('Status updated'); setNotes(''); qc.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (loaded.isError) return <ErrorState error={loaded.error} />;
  if (!f) return <Skeleton className="h-96" />;
  const readOnly = !isAdmin;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF({ ...f, [k]: v });
  const setOpt = (i: number, patch: Partial<AdminOption>) => set('options', f.options.map((o, j) => (j === i ? { ...o, ...patch } : patch.is_correct && (f.type === 'single_choice' || f.type === 'true_false' || f.type === 'arabic_completion') ? { ...o, is_correct: false } : o)));
  const category = cats.data?.find((c) => c.id === f.category_id);
  const d = loaded.data;
  const singleAnswer = f.type === 'single_choice' || f.type === 'true_false' || f.type === 'arabic_completion';

  async function onFile(kind: 'image_path' | 'audio_path', file?: File) {
    if (!file) return;
    setUploading(true);
    try { set(kind, await uploadMedia(file, 'questions')); } catch (e) { toast.error(friendlyError(e)); } finally { setUploading(false); }
  }

  return (
    <>
      <Link to="/admin/questions" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-purple-700 hover:underline"><ArrowLeft className="size-4" /> Question bank</Link>
      <PageHeader eyebrow={isNew ? 'New question' : 'Question'} title={isNew ? 'Write a question' : 'Edit question'} action={d && <StatusBadge s={d.status} />} />
      {d && d.problems.length > 0 && (
        <div className="mb-4 flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert"><AlertTriangle className="size-5 shrink-0" /><div><p className="font-semibold">This question can't be approved yet:</p><ul className="ml-4 list-disc">{d.problems.map((p) => <li key={p}>{p}</li>)}</ul></div></div>
      )}
      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <fieldset disabled={readOnly} className="space-y-6">
          <Card><CardHeader><CardTitle>Question</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Type" htmlFor="q-type"><Select id="q-type" value={f.type} onChange={(e) => { const t = e.target.value as QType; setF({ ...f, type: t, options: defaultOptions(t) }); }}>{Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Difficulty" htmlFor="q-diff"><Select id="q-diff" value={f.difficulty} onChange={(e) => set('difficulty', e.target.value)}>{DIFFICULTIES.map((x) => <option key={x} value={x}>{difficultyLabel(x)}</option>)}</Select></Field>
              <Field label="Category" htmlFor="q-cat"><Select id="q-cat" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value, subcategory_id: '' })}>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Topic" htmlFor="q-sub"><Select id="q-sub" value={f.subcategory_id} onChange={(e) => set('subcategory_id', e.target.value)}><option value="">— none —</option>{category?.subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
              <Field label={f.type === 'fill_blank' ? 'Prompt (use ____ for the blank)' : 'Prompt'} htmlFor="q-prompt" className="sm:col-span-2"><Textarea id="q-prompt" required minLength={3} maxLength={1000} value={f.prompt} onChange={(e) => set('prompt', e.target.value)} /></Field>
              <Field label="Arabic text (optional)" htmlFor="q-ar" className="sm:col-span-2" hint={f.type === 'arabic_completion' ? 'The Arabic phrase learners will complete.' : 'Shown right-to-left in the Amiri typeface.'}><Textarea id="q-ar" dir="rtl" lang="ar" className="arabic text-xl" maxLength={1000} value={f.prompt_arabic} onChange={(e) => set('prompt_arabic', e.target.value)} /></Field>
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle>{f.type === 'fill_blank' ? 'Accepted answers' : f.type === 'matching' ? 'Matching pairs' : 'Answer options'}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {f.type === 'fill_blank' && <p className="text-sm text-ink-500">Any of these will be marked correct. Matching ignores case, punctuation and Arabic diacritics.</p>}
              {f.type === 'matching' && <p className="text-sm text-ink-500">Each item on the left is matched to its partner on the right. Right-hand values must be unique.</p>}
              {f.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  {f.type !== 'fill_blank' && f.type !== 'matching' && (
                    singleAnswer
                      ? <input type="radio" name="correct" aria-label={`Mark option ${i + 1} correct`} className="size-5 accent-[#30204F]" checked={o.is_correct} onChange={() => setOpt(i, { is_correct: true })} />
                      : <Checkbox aria-label={`Mark option ${i + 1} correct`} checked={o.is_correct} onCheckedChange={(c) => setOpt(i, { is_correct: !!c })} />
                  )}
                  <Input aria-label={f.type === 'matching' ? `Left item ${i + 1}` : `Option ${i + 1}`} value={o.text} readOnly={f.type === 'true_false'} dir={hasArabic(o.text) && !/[A-Za-z]/.test(o.text) ? 'rtl' : 'ltr'} className={cn(hasArabic(o.text) && 'arabic text-lg')} onChange={(e) => setOpt(i, { text: e.target.value })} placeholder={f.type === 'matching' ? 'Left' : 'Answer text'} />
                  {f.type === 'matching' && <><span aria-hidden className="text-ink-400">↔</span><Input aria-label={`Right item ${i + 1}`} value={o.match_text ?? ''} onChange={(e) => setOpt(i, { match_text: e.target.value })} placeholder="Right" /></>}
                  {f.type !== 'true_false' && <Button type="button" size="icon" variant="ghost" aria-label={`Remove option ${i + 1}`} disabled={f.options.length <= (f.type === 'fill_blank' ? 1 : 2)} onClick={() => set('options', f.options.filter((_, j) => j !== i))}><Trash2 /></Button>}
                </div>
              ))}
              {f.type !== 'true_false' && f.options.length < 12 && <Button type="button" variant="soft" size="sm" onClick={() => set('options', [...f.options, opt('', f.type === 'fill_blank')])}><Plus /> Add {f.type === 'matching' ? 'pair' : f.type === 'fill_blank' ? 'accepted answer' : 'option'}</Button>}
            </CardContent>
          </Card>
          <Card><CardHeader><CardTitle>Explanation & reference</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Field label="Explanation" htmlFor="q-exp" hint="Shown to learners after they submit. Use gentle, encouraging language."><Textarea id="q-exp" maxLength={2000} value={f.explanation} onChange={(e) => set('explanation', e.target.value)} /></Field>
              <Field label="Source reference" htmlFor="q-ref" hint="Required before approval: e.g. “Qur'an 2:255”, “Sahih al-Bukhari 1”. Never invent references."><Input id="q-ref" maxLength={500} value={f.reference} onChange={(e) => set('reference', e.target.value)} /></Field>
              <div className="flex flex-wrap gap-3">
                {(['image_path', 'audio_path'] as const).map((k) => (
                  <div key={k} className="flex items-center gap-2">
                    <label className={cn('inline-flex cursor-pointer items-center gap-2 rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-800 hover:bg-mist', readOnly && 'pointer-events-none opacity-50')}>
                      {k === 'image_path' ? <ImagePlus className="size-4" /> : <Music className="size-4" />}{f[k] ? `Replace ${k === 'image_path' ? 'image' : 'audio'}` : `Add ${k === 'image_path' ? 'image' : 'audio'}`}
                      <input type="file" className="sr-only" accept={k === 'image_path' ? 'image/png,image/jpeg,image/webp' : 'audio/mpeg,audio/mp4,audio/ogg,audio/wav'} onChange={(e) => onFile(k, e.target.files?.[0])} />
                    </label>
                    {f[k] && <Button type="button" size="sm" variant="ghost" onClick={() => set(k, null)}>Remove</Button>}
                  </div>
                ))}
                {uploading && <span className="text-sm text-ink-500">Uploading…</span>}
              </div>
            </CardContent>
          </Card>
          {isAdmin && (
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="outline" loading={save.isPending && save.variables === 'draft'} disabled={uploading} onClick={() => save.mutate('draft')}>Save draft</Button>
              <Button type="button" loading={save.isPending && save.variables === 'under_review'} disabled={uploading} onClick={() => save.mutate('under_review')}>Save & submit for review</Button>
            </div>
          )}
          {isAdmin && d && ['approved', 'published'].includes(d.status) && <p className="text-right text-xs text-ink-500">Editing an approved question returns it to draft so it is reviewed again.</p>}
        </fieldset>
        <div className="space-y-6">
          <div><h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-400">Learner preview</h2><QuestionPreview q={f} /></div>
          {d && (
            <Card><CardHeader><CardTitle>Scholarly review</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-ink-600">Only questions approved by a reviewer can appear in quizzes. Check the wording, answer key and reference against the source.</p>
                {d.review_notes && <p className="rounded-xl bg-mist p-3"><strong>Notes:</strong> {d.review_notes}</p>}
                {d.reviewed_at && <p className="text-xs text-ink-400">Last reviewed {formatDate(d.reviewed_at)}</p>}
                {d.quizzes.length > 0 && <p className="text-xs text-ink-500">Used in: {d.quizzes.map((z) => z.title).join(', ')}</p>}
                <Field label="Review notes" htmlFor="q-notes"><Textarea id="q-notes" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes for the author…" /></Field>
                <div className="flex flex-wrap gap-2">
                  {d.status !== 'approved' && d.status !== 'published' && <Button size="sm" variant="gold" loading={review.isPending} disabled={d.problems.length > 0} onClick={() => review.mutate('approved')}><CheckCircle2 /> Approve</Button>}
                  {d.status !== 'draft' && <Button size="sm" variant="outline" loading={review.isPending} onClick={() => review.mutate('draft')}><Undo2 /> Return to draft</Button>}
                  {d.status === 'draft' && <Button size="sm" variant="outline" onClick={() => review.mutate('under_review')}>Mark under review</Button>}
                  {isAdmin && d.status !== 'archived' && <Button size="sm" variant="ghost" onClick={() => review.mutate('archived')}>Archive</Button>}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
