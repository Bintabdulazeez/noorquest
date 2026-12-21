import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Badge, Skeleton, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DynamicIcon, ICON_NAMES } from '@/components/brand/icons';
import { cn, formatDate } from '@/lib/utils';
import type { Tables } from '@/lib/database.types';
import { slugify, Td, Th, useAdminCategories } from './shared';

type Json = Record<string, unknown>;
function useSettings() {
  return useQuery({ queryKey: ['admin', 'settings'], queryFn: async () => {
    const { data, error } = await supabase.from('platform_settings').select('*');
    if (error) throw error;
    return Object.fromEntries(data.map((r) => [r.key, r.value as Json])) as Record<string, Json>;
  } });
}
function useSaveSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: Json }) => {
      const { error } = await supabase.from('platform_settings').update({ value: value as never }).eq('key', key);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Settings saved'); qc.invalidateQueries({ queryKey: ['admin', 'settings'] }); qc.invalidateQueries({ queryKey: ['branding'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader eyebrow="Administration" title="Platform settings" />
      <Tabs defaultValue="general">
        <TabsList className="mb-5 flex-wrap">
          <TabsTrigger value="general">General</TabsTrigger><TabsTrigger value="scoring">Points & goals</TabsTrigger><TabsTrigger value="quiz">Quiz defaults</TabsTrigger>
          <TabsTrigger value="ages">Age groups</TabsTrigger><TabsTrigger value="badges">Badges</TabsTrigger><TabsTrigger value="challenges">Daily challenges</TabsTrigger>
        </TabsList>
        <TabsContent value="general"><SettingForm k="branding" title="Branding & contact" fields={[['platform_name', 'Platform name', 'text'], ['tagline', 'Tagline', 'text'], ['support_email', 'Support email', 'email']]} /></TabsContent>
        <TabsContent value="scoring" className="grid gap-6 lg:grid-cols-2">
          <SettingForm k="scoring" title="Points" description="Applied by the server when a quiz is submitted." fields={[['points_per_correct', 'Points per newly correct answer', 'number'], ['completion_bonus', 'Completion bonus (first time)', 'number'], ['pass_bonus', 'Pass bonus (first time)', 'number'], ['perfect_bonus', 'Perfect score bonus (first time)', 'number'], ['daily_challenge_bonus', 'Default daily challenge bonus', 'number']]} />
          <SettingForm k="weekly_goal" title="Weekly goal" description="A gentle target — learners are never penalised for missing it." fields={[['quizzes', 'Quizzes per week', 'number'], ['bonus_points', 'Bonus points', 'number']]} />
        </TabsContent>
        <TabsContent value="quiz"><SettingForm k="quiz_defaults" title="Defaults for new quizzes" fields={[['passing_score', 'Pass mark (%)', 'number'], ['shuffle_questions', 'Shuffle questions', 'bool'], ['shuffle_options', 'Shuffle options', 'bool'], ['show_explanations', 'Show explanations', 'bool'], ['allow_retry', 'Allow retries', 'bool']]} /></TabsContent>
        <TabsContent value="ages"><AgeGroups /></TabsContent>
        <TabsContent value="badges"><Badges /></TabsContent>
        <TabsContent value="challenges"><Challenges /></TabsContent>
      </Tabs>
    </>
  );
}

function SettingForm({ k, title, description, fields }: { k: string; title: string; description?: string; fields: [string, string, 'text' | 'email' | 'number' | 'bool'][] }) {
  const s = useSettings();
  const save = useSaveSetting();
  const [v, setV] = useState<Json | null>(null);
  useEffect(() => { if (s.data) setV(s.data[k] ?? {}); }, [s.data, k]);
  if (!v) return <Skeleton className="h-64" />;
  return (
    <Card><CardHeader><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ key: k, value: v }); }}>
          {fields.map(([f, label, type]) => type === 'bool'
            ? <label key={f} className="flex items-center justify-between text-sm font-medium">{label}<Switch checked={!!v[f]} onCheckedChange={(c) => setV({ ...v, [f]: c })} /></label>
            : <Field key={f} label={label} htmlFor={`${k}-${f}`}><Input id={`${k}-${f}`} type={type} required min={type === 'number' ? 0 : undefined} max={type === 'number' ? 1000 : undefined} value={String(v[f] ?? '')} onChange={(e) => setV({ ...v, [f]: type === 'number' ? Number(e.target.value) : e.target.value })} /></Field>)}
          <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}

type Age = Tables<'age_groups'>;
function AgeGroups() {
  const qc = useQueryClient();
  const [edit, setEdit] = useState<Partial<Age> | null>(null);
  const q = useQuery({ queryKey: ['admin', 'age-groups'], queryFn: async () => { const { data, error } = await supabase.from('age_groups').select('*').order('sort_order'); if (error) throw error; return data; } });
  const save = useMutation({
    mutationFn: async (a: Partial<Age>) => {
      const row = { name: a.name!, slug: a.slug || slugify(a.name!), level_label: a.level_label!, min_age: Number(a.min_age), max_age: a.max_age ? Number(a.max_age) : null, sort_order: Number(a.sort_order ?? 0), is_active: a.is_active ?? true };
      const { error } = a.id ? await supabase.from('age_groups').update(row).eq('id', a.id) : await supabase.from('age_groups').insert(row);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Age group saved'); setEdit(null); qc.invalidateQueries({ queryKey: ['admin', 'age-groups'] }); qc.invalidateQueries({ queryKey: ['age-groups'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  return (
    <Card className="overflow-x-auto">
      <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Age groups</CardTitle><CardDescription>Deactivate instead of deleting so existing learners keep their group.</CardDescription></div><Button onClick={() => setEdit({ is_active: true, sort_order: (q.data?.length ?? 0) + 1 })}><Plus /> Add</Button></CardHeader>
      <table className="w-full"><thead className="bg-mist"><tr><Th>Name</Th><Th>Level</Th><Th>Ages</Th><Th>Active</Th><Th /></tr></thead>
        <tbody className="divide-y divide-purple-50">{q.data?.map((a) => (
          <tr key={a.id}><Td className="font-semibold">{a.name}</Td><Td>{a.level_label}</Td><Td>{a.min_age}{a.max_age ? `–${a.max_age}` : '+'}</Td><Td>{a.is_active ? <Badge>active</Badge> : <Badge tone="outline">inactive</Badge>}</Td>
            <Td><Button size="icon" variant="ghost" aria-label={`Edit ${a.name}`} onClick={() => setEdit(a)}><Pencil /></Button></Td></tr>))}</tbody></table>
      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent title={edit.id ? 'Edit age group' : 'New age group'}>
            <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(edit); }}>
              <Field label="Name" htmlFor="ag-name" className="col-span-2"><Input id="ag-name" required value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Level label" htmlFor="ag-level"><Input id="ag-level" required value={edit.level_label ?? ''} onChange={(e) => setEdit({ ...edit, level_label: e.target.value })} /></Field>
              <Field label="Order" htmlFor="ag-order"><Input id="ag-order" type="number" value={edit.sort_order ?? 0} onChange={(e) => setEdit({ ...edit, sort_order: Number(e.target.value) })} /></Field>
              <Field label="Minimum age" htmlFor="ag-min"><Input id="ag-min" type="number" required min={2} max={99} value={edit.min_age ?? ''} onChange={(e) => setEdit({ ...edit, min_age: Number(e.target.value) })} /></Field>
              <Field label="Maximum age" htmlFor="ag-max" hint="Blank for no upper limit"><Input id="ag-max" type="number" min={2} max={99} value={edit.max_age ?? ''} onChange={(e) => setEdit({ ...edit, max_age: e.target.value ? Number(e.target.value) : null })} /></Field>
              <label className="col-span-2 flex items-center justify-between text-sm font-medium">Active<Switch checked={edit.is_active ?? true} onCheckedChange={(c) => setEdit({ ...edit, is_active: c })} /></label>
              <div className="col-span-2 flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

type BadgeRow = Tables<'badges'>;
const CRITERIA: Record<string, string> = { quizzes_completed: 'Quizzes completed', quizzes_passed: 'Quizzes passed', category_quizzes: 'Quizzes passed in a category', perfect_scores: 'Perfect scores', streak: 'Day streak', total_points: 'Total points', daily_challenges: 'Daily challenges completed' };
function Badges() {
  const qc = useQueryClient();
  const cats = useAdminCategories();
  const [edit, setEdit] = useState<{ id?: string; name: string; slug: string; description: string; icon: string; tier: string; type: string; threshold: number; category: string; points_reward: number; is_active: boolean; sort_order: number } | null>(null);
  const q = useQuery({ queryKey: ['admin', 'badges'], queryFn: async () => { const { data, error } = await supabase.from('badges').select('*').order('sort_order'); if (error) throw error; return data; } });
  const save = useMutation({
    mutationFn: async () => {
      const e = edit!;
      const row = { name: e.name, slug: e.slug || slugify(e.name), description: e.description, icon: e.icon, tier: e.tier as BadgeRow['tier'], points_reward: e.points_reward, is_active: e.is_active, sort_order: e.sort_order,
        criteria: (e.type === 'category_quizzes' ? { type: e.type, threshold: e.threshold, category: e.category } : { type: e.type, threshold: e.threshold }) as never };
      const { error } = e.id ? await supabase.from('badges').update(row).eq('id', e.id) : await supabase.from('badges').insert(row);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Badge saved'); setEdit(null); qc.invalidateQueries({ queryKey: ['admin', 'badges'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  return (
    <Card className="overflow-x-auto">
      <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Badges</CardTitle><CardDescription>Badges are awarded automatically by the server when criteria are met.</CardDescription></div>
        <Button onClick={() => setEdit({ name: '', slug: '', description: '', icon: 'award', tier: 'bronze', type: 'quizzes_completed', threshold: 1, category: '', points_reward: 0, is_active: true, sort_order: (q.data?.length ?? 0) + 1 })}><Plus /> Add badge</Button></CardHeader>
      <table className="w-full min-w-[640px]"><thead className="bg-mist"><tr><Th>Badge</Th><Th>Criteria</Th><Th>Tier</Th><Th>Reward</Th><Th>Active</Th><Th /></tr></thead>
        <tbody className="divide-y divide-purple-50">{q.data?.map((b) => {
          const c = b.criteria as { type: string; threshold: number; category?: string };
          return (
            <tr key={b.id}><Td><span className="flex items-center gap-2 font-semibold"><DynamicIcon name={b.icon} className="size-5 text-gold-600" />{b.name}</span></Td>
              <Td>{CRITERIA[c.type]} ≥ {c.threshold}{c.category ? ` (${c.category})` : ''}</Td><Td className="capitalize">{b.tier}</Td><Td>{b.points_reward} pts</Td>
              <Td><Switch aria-label={`${b.name} active`} checked={b.is_active} onCheckedChange={async (v) => { const { error } = await supabase.from('badges').update({ is_active: v }).eq('id', b.id); if (error) toast.error(friendlyError(error)); qc.invalidateQueries({ queryKey: ['admin', 'badges'] }); }} /></Td>
              <Td><Button size="icon" variant="ghost" aria-label={`Edit ${b.name}`} onClick={() => setEdit({ id: b.id, name: b.name, slug: b.slug, description: b.description, icon: b.icon, tier: b.tier, type: c.type, threshold: c.threshold, category: c.category ?? '', points_reward: b.points_reward, is_active: b.is_active, sort_order: b.sort_order })}><Pencil /></Button></Td></tr>);
        })}</tbody></table>
      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent title={edit.id ? 'Edit badge' : 'New badge'} wide>
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
              <Field label="Name" htmlFor="b-name"><Input id="b-name" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value, slug: edit.id ? edit.slug : slugify(e.target.value) })} /></Field>
              <Field label="Tier" htmlFor="b-tier"><Select id="b-tier" value={edit.tier} onChange={(e) => setEdit({ ...edit, tier: e.target.value })}><option>bronze</option><option>silver</option><option>gold</option></Select></Field>
              <Field label="Description" htmlFor="b-desc" className="sm:col-span-2"><Textarea id="b-desc" maxLength={500} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
              <Field label="Awarded for" htmlFor="b-type"><Select id="b-type" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{Object.entries(CRITERIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Field label="Threshold" htmlFor="b-th"><Input id="b-th" type="number" min={1} max={100000} required value={edit.threshold} onChange={(e) => setEdit({ ...edit, threshold: Number(e.target.value) })} /></Field>
              {edit.type === 'category_quizzes' && <Field label="Category" htmlFor="b-cat"><Select id="b-cat" required value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}><option value="">Choose…</option>{cats.data?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</Select></Field>}
              <Field label="Bonus points" htmlFor="b-pts"><Input id="b-pts" type="number" min={0} max={1000} value={edit.points_reward} onChange={(e) => setEdit({ ...edit, points_reward: Number(e.target.value) })} /></Field>
              <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-semibold text-purple-900">Icon</legend>
                <div className="flex flex-wrap gap-2">{ICON_NAMES.map((n) => <button type="button" key={n} aria-label={n} aria-pressed={edit.icon === n} onClick={() => setEdit({ ...edit, icon: n })} className={cn('grid size-10 place-items-center rounded-xl border', edit.icon === n ? 'border-royal bg-purple-50 text-royal' : 'border-purple-100 text-ink-500')}><DynamicIcon name={n} className="size-5" /></button>)}</div>
              </fieldset>
              <div className="flex justify-end gap-3 sm:col-span-2"><Button type="button" variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button type="submit" loading={save.isPending}>Save badge</Button></div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

function Challenges() {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ challenge_date: today, quiz_id: '', age_group_id: '', bonus_points: 30 });
  const list = useQuery({ queryKey: ['admin', 'challenges'], queryFn: async () => { const { data, error } = await supabase.from('daily_challenges').select('id, challenge_date, bonus_points, age_group_id, quizzes(title), age_groups(name)').gte('challenge_date', new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).order('challenge_date', { ascending: false }).limit(60); if (error) throw error; return data; } });
  const quizzes = useQuery({ queryKey: ['admin', 'published-quizzes'], queryFn: async () => { const { data, error } = await supabase.from('quizzes').select('id, title').eq('status', 'published').order('title'); if (error) throw error; return data; } });
  const ages = useQuery({ queryKey: ['admin', 'age-groups'], queryFn: async () => { const { data, error } = await supabase.from('age_groups').select('*').order('sort_order'); if (error) throw error; return data; } });
  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('daily_challenges').upsert({ challenge_date: form.challenge_date, quiz_id: form.quiz_id, age_group_id: form.age_group_id ? Number(form.age_group_id) : null, bonus_points: form.bonus_points }, { onConflict: 'challenge_date,age_group_id' });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Challenge scheduled'); qc.invalidateQueries({ queryKey: ['admin', 'challenges'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('daily_challenges').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'challenges'] }),
    onError: (e) => toast.error(friendlyError(e)),
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
      <Card><CardHeader><CardTitle>Schedule a challenge</CardTitle><CardDescription>Days without a scheduled challenge get one picked automatically from published quizzes.</CardDescription></CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
            <Field label="Date" htmlFor="ch-date"><Input id="ch-date" type="date" required min={today} value={form.challenge_date} onChange={(e) => setForm({ ...form, challenge_date: e.target.value })} /></Field>
            <Field label="Quiz" htmlFor="ch-quiz"><Select id="ch-quiz" required value={form.quiz_id} onChange={(e) => setForm({ ...form, quiz_id: e.target.value })}><option value="">Choose a published quiz…</option>{quizzes.data?.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}</Select></Field>
            <Field label="Age group" htmlFor="ch-age"><Select id="ch-age" value={form.age_group_id} onChange={(e) => setForm({ ...form, age_group_id: e.target.value })}><option value="">All learners</option>{ages.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
            <Field label="Bonus points" htmlFor="ch-bonus"><Input id="ch-bonus" type="number" min={0} max={1000} value={form.bonus_points} onChange={(e) => setForm({ ...form, bonus_points: Number(e.target.value) })} /></Field>
            <div className="flex justify-end"><Button type="submit" loading={add.isPending}>Schedule</Button></div>
          </form>
        </CardContent>
      </Card>
      <Card className="overflow-x-auto"><CardHeader><CardTitle>Recent & upcoming</CardTitle></CardHeader>
        <table className="w-full"><thead className="bg-mist"><tr><Th>Date</Th><Th>Quiz</Th><Th>For</Th><Th>Bonus</Th><Th /></tr></thead>
          <tbody className="divide-y divide-purple-50">{list.data?.map((c) => (
            <tr key={c.id}><Td className="whitespace-nowrap">{formatDate(c.challenge_date, { weekday: 'short', day: 'numeric', month: 'short' })}</Td><Td>{(c.quizzes as { title: string } | null)?.title}</Td><Td>{(c.age_groups as { name: string } | null)?.name ?? 'Everyone'}</Td><Td>{c.bonus_points}</Td>
              <Td>{c.challenge_date > today && <Button size="icon" variant="ghost" aria-label="Remove challenge" onClick={() => remove.mutate(c.id)}><Trash2 /></Button>}</Td></tr>))}</tbody></table>
      </Card>
    </div>
  );
}
