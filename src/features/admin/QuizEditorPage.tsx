import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Checkbox, Skeleton, Switch } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/states';
import { DIFFICULTIES, difficultyLabel, QUESTION_TYPE_LABELS } from '@/lib/utils';
import { rpc, useAgeGroups } from '@/features/student/api';
import { StatusBadge, useAdminCategories } from './shared';
import { QuestionPreview, type AdminQuestionLike } from './QuestionPreview';

type QuizForm = {
  id?: string; category_id: string; subcategory_id: string; title: string; description: string; difficulty: string; mode: string; feedback_mode: string;
  question_count: string; time_limit_minutes: string; passing_score: number; shuffle_questions: boolean; shuffle_options: boolean; show_explanations: boolean;
  allow_retry: boolean; max_attempts: string; scholarly_approach: string; estimated_minutes: number; cover_image_path: string | null; age_group_ids: number[]; status: string;
};
type QRow = { id: string; prompt: string; type: string; status: string; difficulty: string };

const blank = (category_id = ''): QuizForm => ({ category_id, subcategory_id: '', title: '', description: '', difficulty: 'beginner', mode: 'test', feedback_mode: 'end_of_quiz', question_count: '', time_limit_minutes: '', passing_score: 60, shuffle_questions: true, shuffle_options: true, show_explanations: true, allow_retry: true, max_attempts: '', scholarly_approach: '', estimated_minutes: 5, cover_image_path: null, age_group_ids: [], status: 'draft' });

export default function QuizEditorPage() {
  const { quizId } = useParams();
  const isNew = !quizId || quizId === 'new';
  const nav = useNavigate();
  const qc = useQueryClient();
  const cats = useAdminCategories();
  const ages = useAgeGroups();
  const [f, setF] = useState<QuizForm | null>(isNew ? blank() : null);
  const [selected, setSelected] = useState<QRow[]>([]);
  const [picker, setPicker] = useState(false);
  const [preview, setPreview] = useState(false);

  const existing = useQuery({
    queryKey: ['admin', 'quiz', quizId], enabled: !isNew,
    queryFn: async () => {
      const { data, error } = await supabase.from('quizzes').select('*, quiz_age_groups(age_group_id), quiz_questions(position, questions(id, prompt, type, status, difficulty))').eq('id', quizId!).single();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    const d = existing.data;
    if (!d || f?.id === d.id) return;
    setF({
      id: d.id, category_id: d.category_id, subcategory_id: d.subcategory_id ?? '', title: d.title, description: d.description, difficulty: d.difficulty, mode: d.mode,
      feedback_mode: d.feedback_mode, question_count: d.question_count?.toString() ?? '', time_limit_minutes: d.time_limit_seconds ? String(d.time_limit_seconds / 60) : '',
      passing_score: d.passing_score, shuffle_questions: d.shuffle_questions, shuffle_options: d.shuffle_options, show_explanations: d.show_explanations, allow_retry: d.allow_retry,
      max_attempts: d.max_attempts?.toString() ?? '', scholarly_approach: d.scholarly_approach ?? '', estimated_minutes: d.estimated_minutes, cover_image_path: d.cover_image_path,
      age_group_ids: d.quiz_age_groups.map((a) => a.age_group_id), status: d.status,
    });
    setSelected([...d.quiz_questions].sort((a, b) => a.position - b.position).map((qq) => qq.questions as unknown as QRow).filter(Boolean));
  }, [existing.data, f?.id]);
  useEffect(() => { if (isNew && f && !f.category_id && cats.data?.[0]) setF({ ...f, category_id: cats.data[0].id }); }, [cats.data, isNew, f]);
  // Apply the admin-configured defaults to brand-new quizzes.
  const defaults = useQuery({ queryKey: ['admin', 'settings', 'quiz_defaults'], enabled: isNew, queryFn: async () => {
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'quiz_defaults').maybeSingle();
    if (error) throw error;
    return (data?.value ?? {}) as Partial<Record<'passing_score' | 'shuffle_questions' | 'shuffle_options' | 'show_explanations' | 'allow_retry', number | boolean>>;
  } });
  useEffect(() => {
    const d = defaults.data;
    if (!isNew || !d) return;
    setF((x) => x && { ...x, passing_score: Number(d.passing_score ?? x.passing_score), shuffle_questions: d.shuffle_questions as boolean ?? x.shuffle_questions, shuffle_options: d.shuffle_options as boolean ?? x.shuffle_options, show_explanations: d.show_explanations as boolean ?? x.show_explanations, allow_retry: d.allow_retry as boolean ?? x.allow_retry });
  }, [defaults.data, isNew]);

  const category = cats.data?.find((c) => c.id === f?.category_id);
  const save = useMutation({
    mutationFn: async () => {
      if (!f) return;
      const minutes = Number(f.time_limit_minutes);
      const id = await rpc<string>('admin_save_quiz', {
        p_payload: {
          id: f.id ?? null, category_id: f.category_id, subcategory_id: f.subcategory_id || null, title: f.title.trim(), description: f.description.trim(),
          difficulty: f.difficulty, mode: f.mode, feedback_mode: f.mode === 'practice' ? f.feedback_mode : 'end_of_quiz',
          question_count: f.question_count ? Number(f.question_count) : null, time_limit_seconds: f.time_limit_minutes ? Math.round(minutes * 60) : null,
          passing_score: f.passing_score, shuffle_questions: f.shuffle_questions, shuffle_options: f.shuffle_options, show_explanations: f.show_explanations,
          allow_retry: f.allow_retry, max_attempts: f.max_attempts ? Number(f.max_attempts) : null, scholarly_approach: f.scholarly_approach.trim() || null,
          estimated_minutes: f.estimated_minutes, cover_image_path: f.cover_image_path, age_group_ids: f.age_group_ids,
        },
      });
      await rpc('admin_set_quiz_questions', { p_quiz: id, p_question_ids: selected.map((s) => s.id) });
      return id;
    },
    onSuccess: (id) => {
      toast.success('Quiz saved');
      qc.invalidateQueries({ queryKey: ['admin'] });
      if (isNew && id) nav(`/admin/quizzes/${id}`, { replace: true });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const setStatus = useMutation({
    mutationFn: async (status: 'draft' | 'published' | 'archived') => {
      const { error } = await supabase.from('quizzes').update({ status }).eq('id', f!.id!);
      if (error) throw error;
      return status;
    },
    onSuccess: (s) => { toast.success(s === 'published' ? 'Quiz published — learners can now see it' : `Quiz moved to ${s}`); setF((x) => x && { ...x, status: s }); qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['categories-overview'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (existing.isError) return <ErrorState error={existing.error} />;
  if (!f) return <Skeleton className="h-96" />;
  const set = <K extends keyof QuizForm>(k: K, v: QuizForm[K]) => setF({ ...f, [k]: v });
  const approvedCount = selected.filter((s) => s.status === 'approved' || s.status === 'published').length;
  const move = (i: number, d: number) => { const n = [...selected]; [n[i], n[i + d]] = [n[i + d], n[i]]; setSelected(n); };

  return (
    <>
      <Link to="/admin/quizzes" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-purple-700 hover:underline"><ArrowLeft className="size-4" /> All quizzes</Link>
      <PageHeader eyebrow={isNew ? 'New quiz' : 'Edit quiz'} title={f.title || 'Untitled quiz'}
        action={<div className="flex flex-wrap items-center gap-2">
          {!isNew && <StatusBadge s={f.status} />}
          <Button variant="outline" onClick={() => setPreview(true)} disabled={!selected.length}><Eye /> Preview</Button>
          {!isNew && f.status !== 'published' && <Button variant="gold" loading={setStatus.isPending} onClick={() => setStatus.mutate('published')} disabled={save.isPending}>Publish</Button>}
          {!isNew && f.status === 'published' && <Button variant="outline" loading={setStatus.isPending} onClick={() => setStatus.mutate('draft')}>Unpublish</Button>}
          {!isNew && f.status !== 'archived' && <Button variant="ghost" onClick={() => setStatus.mutate('archived')}>Archive</Button>}
        </div>} />
      <form className="grid gap-6 xl:grid-cols-[3fr_2fr]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" htmlFor="qz-title" className="sm:col-span-2"><Input id="qz-title" required minLength={3} maxLength={140} value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
              <Field label="Description" htmlFor="qz-desc" className="sm:col-span-2"><Textarea id="qz-desc" maxLength={2000} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
              <Field label="Category" htmlFor="qz-cat"><Select id="qz-cat" required value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value, subcategory_id: '' })}>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Topic" htmlFor="qz-sub"><Select id="qz-sub" value={f.subcategory_id} onChange={(e) => set('subcategory_id', e.target.value)}><option value="">— none —</option>{category?.subcategories.filter((s) => !s.is_archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
              <Field label="Difficulty" htmlFor="qz-diff"><Select id="qz-diff" value={f.difficulty} onChange={(e) => set('difficulty', e.target.value)}>{DIFFICULTIES.map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}</Select></Field>
              <Field label="Estimated minutes" htmlFor="qz-est"><Input id="qz-est" type="number" min={1} max={180} value={f.estimated_minutes} onChange={(e) => set('estimated_minutes', Number(e.target.value))} /></Field>
              <Field label="Scholarly approach (optional)" htmlFor="qz-sch" className="sm:col-span-2" hint="e.g. “Follows the Hanafi school” or “Points agreed upon by the four schools”"><Input id="qz-sch" maxLength={300} value={f.scholarly_approach} onChange={(e) => set('scholarly_approach', e.target.value)} /></Field>
              <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-semibold text-purple-900">Suitable age groups</legend>
                <div className="flex flex-wrap gap-3">{ages.data?.map((a) => (
                  <label key={a.id} className="flex items-center gap-2 rounded-full border border-purple-100 px-3 py-1.5 text-sm">
                    <Checkbox checked={f.age_group_ids.includes(a.id)} onCheckedChange={(c) => set('age_group_ids', c ? [...f.age_group_ids, a.id] : f.age_group_ids.filter((x) => x !== a.id))} /> {a.name} · {a.level_label}
                  </label>))}</div>
              </fieldset>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Questions ({selected.length})</CardTitle><CardDescription>{approvedCount} approved — only approved questions are shown to learners.</CardDescription></div>
              <Button type="button" variant="soft" onClick={() => setPicker(true)}><Plus /> Add questions</Button></CardHeader>
            <CardContent>
              {selected.length === 0 ? <p className="rounded-2xl bg-mist p-6 text-center text-sm text-ink-500">No questions yet. Add existing ones or <Link to="/admin/questions/new" className="font-semibold text-purple-700 underline">write a new question</Link>.</p> : (
                <ol className="divide-y divide-purple-50 rounded-2xl border border-purple-50">
                  {selected.map((s, i) => (
                    <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                      <span className="w-6 text-center text-sm font-bold text-ink-400">{i + 1}</span>
                      <div className="min-w-0 flex-1"><Link to={`/admin/questions/${s.id}`} className="line-clamp-1 text-sm font-medium text-purple-900 hover:underline">{s.prompt}</Link><p className="text-xs text-ink-400">{QUESTION_TYPE_LABELS[s.type]} · {difficultyLabel(s.difficulty)}</p></div>
                      <StatusBadge s={s.status} />
                      <div className="flex">
                        <Button type="button" size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                        <Button type="button" size="icon" variant="ghost" aria-label="Move down" disabled={i === selected.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                        <Button type="button" size="icon" variant="ghost" aria-label="Remove from quiz" onClick={() => setSelected(selected.filter((x) => x.id !== s.id))}><Trash2 /></Button>
                      </div>
                    </li>))}
                </ol>)}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Quiz settings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Field label="Mode" htmlFor="qz-mode"><Select id="qz-mode" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value, feedback_mode: e.target.value === 'test' ? 'end_of_quiz' : f.feedback_mode })}><option value="test">Test — answers revealed after submitting</option><option value="practice">Practice — learners may check answers</option></Select></Field>
              <Field label="Feedback" htmlFor="qz-fb" hint={f.mode === 'test' ? 'Immediate feedback is only available in practice mode.' : undefined}><Select id="qz-fb" value={f.feedback_mode} disabled={f.mode !== 'practice'} onChange={(e) => set('feedback_mode', e.target.value)}><option value="end_of_quiz">At the end</option><option value="immediate">Immediately after each question</option></Select></Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Questions per attempt" htmlFor="qz-count" hint="Blank = all"><Input id="qz-count" type="number" min={1} max={100} value={f.question_count} onChange={(e) => set('question_count', e.target.value)} /></Field>
                <Field label="Time limit (min)" htmlFor="qz-time" hint="Blank = untimed"><Input id="qz-time" type="number" min={0.5} max={120} step={0.5} value={f.time_limit_minutes} onChange={(e) => set('time_limit_minutes', e.target.value)} /></Field>
                <Field label="Pass mark (%)" htmlFor="qz-pass"><Input id="qz-pass" type="number" min={0} max={100} value={f.passing_score} onChange={(e) => set('passing_score', Number(e.target.value))} /></Field>
                <Field label="Max attempts" htmlFor="qz-max" hint="Blank = unlimited"><Input id="qz-max" type="number" min={1} max={100} value={f.max_attempts} onChange={(e) => set('max_attempts', e.target.value)} disabled={!f.allow_retry} /></Field>
              </div>
              {([['shuffle_questions', 'Shuffle question order'], ['shuffle_options', 'Shuffle answer options'], ['show_explanations', 'Show explanations in results'], ['allow_retry', 'Allow retries']] as const).map(([k, label]) => (
                <label key={k} className="flex items-center justify-between gap-3 text-sm font-medium text-ink-700">{label}<Switch checked={f[k]} onCheckedChange={(v) => set(k, v)} /></label>
              ))}
            </CardContent>
          </Card>
          <div className="sticky bottom-20 flex justify-end gap-3 lg:bottom-4"><Button type="submit" size="lg" loading={save.isPending}>Save quiz</Button></div>
        </div>
      </form>
      {picker && <QuestionPicker categoryId={f.category_id} exclude={selected.map((s) => s.id)} onClose={() => setPicker(false)} onAdd={(rows) => { setSelected([...selected, ...rows]); setPicker(false); }} />}
      {preview && <QuizPreview ids={selected.map((s) => s.id)} title={f.title} onClose={() => setPreview(false)} />}
    </>
  );
}

function QuestionPicker({ categoryId, exclude, onClose, onAdd }: { categoryId: string; exclude: string[]; onClose: () => void; onAdd: (r: QRow[]) => void }) {
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  const [chosen, setChosen] = useState<QRow[]>([]);
  const q = useQuery({
    queryKey: ['admin', 'picker', categoryId, all],
    queryFn: async () => {
      let query = supabase.from('questions').select('id, prompt, type, status, difficulty').neq('status', 'archived').order('updated_at', { ascending: false }).limit(300);
      if (!all) query = query.eq('category_id', categoryId);
      const { data, error } = await query;
      if (error) throw error;
      return data as QRow[];
    },
  });
  const rows = useMemo(() => (q.data ?? []).filter((r) => !exclude.includes(r.id) && r.prompt.toLowerCase().includes(search.toLowerCase())), [q.data, exclude, search]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Add questions" description="Draft questions can be added, but only approved ones reach learners." wide>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input aria-label="Search questions" className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" /></div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={all} onCheckedChange={setAll} /> All categories</label>
        </div>
        <div className="max-h-[50vh] overflow-y-auto rounded-2xl border border-purple-50">
          {q.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? <p className="p-6 text-center text-sm text-ink-500">No more questions to add.</p> : rows.map((r) => {
            const on = chosen.some((c) => c.id === r.id);
            return (
              <label key={r.id} className="flex cursor-pointer items-center gap-3 border-b border-purple-50 px-3 py-2.5 last:border-0 hover:bg-mist">
                <Checkbox checked={on} onCheckedChange={(c) => setChosen(c ? [...chosen, r] : chosen.filter((x) => x.id !== r.id))} />
                <span className="flex-1 text-sm">{r.prompt}<span className="block text-xs text-ink-400">{QUESTION_TYPE_LABELS[r.type]}</span></span>
                <StatusBadge s={r.status} />
              </label>);
          })}
        </div>
        <div className="mt-4 flex justify-end gap-3"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!chosen.length} onClick={() => onAdd(chosen)}>Add {chosen.length || ''} question{chosen.length === 1 ? '' : 's'}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

function QuizPreview({ ids, title, onClose }: { ids: string[]; title: string; onClose: () => void }) {
  const [i, setI] = useState(0);
  const q = useQuery({ queryKey: ['admin', 'question', ids[i]], queryFn: () => rpc<AdminQuestionLike & { status: string }>('admin_get_question', { p_question: ids[i] }) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Preview: ${title || 'Untitled quiz'}`} description={`Question ${i + 1} of ${ids.length} — shown as learners will see it.`} wide>
        {q.data ? <QuestionPreview key={ids[i]} q={q.data} /> : <Skeleton className="h-64" />}
        <div className="mt-4 flex justify-between"><Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</Button><Button disabled={i === ids.length - 1} onClick={() => setI(i + 1)}>Next</Button></div>
      </DialogContent>
    </Dialog>
  );
}
