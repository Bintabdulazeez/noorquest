import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { ArrowLeft, Flame, KeyRound, Link2Off, PauseCircle, PlayCircle, Plus, Trash2, TrendingDown, TrendingUp, Trophy, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/AppShell';
import { Avatar, DynamicIcon } from '@/components/brand/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/form';
import { Badge, Skeleton, Switch } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { friendlyError } from '@/lib/errors';
import { levelTitle } from '@/lib/levels';
import { cn, formatDate, formatDuration, relativeTime } from '@/lib/utils';
import { rpc, useAgeGroups } from '@/features/student/api';

type Child = { id: string; display_name: string; nickname: string; avatar: string; status: string; age_group_id: number | null; age_group: string | null; leaderboard_visible: boolean; total_points: number; level: number; quizzes_completed: number; average_score: number | null; streak: number; last_active: string | null; this_week: number; badges: number };
type Report = { summary: Child; categories: { slug: string; name: string; icon: string; attempts: number; average: number | null }[]; history: { attempt_id: string; title: string; category_name: string; percentage: number; passed: boolean; points_earned: number; time_taken_seconds: number; created_at: string }[]; trend: { date: string; average: number; count: number }[]; badges: { name: string; icon: string; tier: string; awarded_at: string }[] };

export function ParentDashboard() {
  const q = useQuery({ queryKey: ['parent-overview'], queryFn: () => rpc<{ children: Child[] }>('get_parent_overview') });
  return (
    <>
      <PageHeader eyebrow="Parent dashboard" title="Your family's learning" subtitle="Follow progress, celebrate milestones and manage settings." action={<LinkChildDialog />} />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending && <div className="grid gap-5 md:grid-cols-2"><Skeleton className="h-56" /><Skeleton className="h-56" /></div>}
      {q.data && q.data.children.length === 0 && (
        <EmptyState icon={UserPlus} title="Link your first child" body="Ask your child to sign in, open Settings → Family, and tap “Create link code”. Then enter the code here." action={<LinkChildDialog />} />
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {q.data?.children.map((c) => (
          <Link key={c.id} to={`/parent/child/${c.id}`} className="block rounded-3xl border border-purple-100 bg-white p-6 shadow-soft transition-shadow hover:shadow-lift">
            <div className="flex items-center gap-4">
              <Avatar name={c.avatar} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-purple-900">{c.display_name}</p>
                <p className="text-sm text-ink-500">Level {c.level} · {levelTitle(c.level)}{c.age_group ? ` · ${c.age_group}` : ''}</p>
              </div>
              {c.status === 'paused' && <Badge tone="gold"><PauseCircle /> Paused</Badge>}
            </div>
            <dl className="mt-5 grid grid-cols-4 gap-2 text-center">
              {[['Quizzes', c.quizzes_completed], ['Average', c.average_score != null ? `${Math.round(c.average_score)}%` : '—'], ['Streak', `${c.streak}d`], ['This week', c.this_week]].map(([l, v]) => (
                <div key={l as string} className="rounded-xl bg-mist p-2"><dd className="font-display text-lg font-bold text-purple-900">{v}</dd><dt className="text-[11px] text-ink-500">{l}</dt></div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-ink-400">Last active {relativeTime(c.last_active)}</p>
          </Link>
        ))}
      </div>
    </>
  );
}

function LinkChildDialog() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: () => rpc<{ ok: boolean; error?: string; child?: { display_name: string } }>('link_child', { p_code: code }),
    onSuccess: (r) => {
      if (!r.ok) { setError(r.error ?? 'That code did not work.'); return; }
      toast.success(`Linked with ${r.child?.display_name}`);
      setOpen(false); setCode(''); setError(null);
      qc.invalidateQueries({ queryKey: ['parent-overview'] });
    },
    onError: (e) => setError(friendlyError(e)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}><Plus /> Link a child</Button>
      <DialogContent title="Link a child's account" description="Your child creates the code in their account under Settings → Family. Codes work once and expire after 24 hours.">
        <form onSubmit={(e) => { e.preventDefault(); setError(null); if (code.replace(/\W/g, '').length !== 8) { setError('Codes have 8 letters and numbers.'); return; } m.mutate(); }} className="space-y-4">
          <Field label="Link code" htmlFor="link-code" error={error}>
            <Input id="link-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. 7KQ2MWXR" autoComplete="off" className="font-display text-xl tracking-[0.2em]" maxLength={12} />
          </Field>
          <Button type="submit" className="w-full" loading={m.isPending}><KeyRound /> Link account</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ChildReportPage() {
  const { childId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const ages = useAgeGroups();
  const q = useQuery({ queryKey: ['child-report', childId], queryFn: () => rpc<Report>('get_child_report', { p_child: childId }) });
  const [confirm, setConfirm] = useState<'unlink' | 'delete' | null>(null);
  const [typed, setTyped] = useState('');
  const upd = useMutation({
    mutationFn: (settings: Record<string, unknown>) => rpc('parent_update_child', { p_child: childId, p_settings: settings }),
    onSuccess: () => { toast.success('Settings updated'); qc.invalidateQueries({ queryKey: ['child-report', childId] }); qc.invalidateQueries({ queryKey: ['parent-overview'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const destructive = useMutation({
    mutationFn: (kind: 'unlink' | 'delete') => rpc(kind === 'unlink' ? 'parent_unlink_child' : 'parent_delete_child_account', { p_child: childId }),
    onSuccess: (_d, kind) => { toast.success(kind === 'unlink' ? 'Account unlinked' : 'Account and data deleted'); qc.invalidateQueries({ queryKey: ['parent-overview'] }); navigate('/parent', { replace: true }); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const { summary: c, categories, history, badges } = q.data;
  const attempted = categories.filter((x) => x.attempts > 0 && x.average != null);
  const weakest = [...attempted].sort((a, b) => (a.average ?? 0) - (b.average ?? 0))[0];
  const strongest = [...attempted].sort((a, b) => (b.average ?? 0) - (a.average ?? 0))[0];

  return (
    <>
      <Link to="/parent" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-purple-700 hover:underline"><ArrowLeft className="size-4" /> All children</Link>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar name={c.avatar} size="lg" />
        <div className="flex-1"><h1 className="text-3xl font-bold">{c.display_name}</h1><p className="text-ink-500">Public nickname: {c.nickname} · Level {c.level} · {c.total_points} points</p></div>
        {c.status === 'paused' && <Badge tone="gold" className="text-sm"><PauseCircle /> Learning paused</Badge>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[[Trophy, 'Quizzes completed', c.quizzes_completed], [TrendingUp, 'Average score', c.average_score != null ? `${Math.round(c.average_score)}%` : '—'], [Flame, 'Current streak', `${c.streak} days`], [Trophy, 'Badges', c.badges]].map(([Icon, l, v]) => {
          const I = Icon as typeof Trophy;
          return <Card key={l as string} className="p-5"><I className="size-5 text-purple-500" /><p className="mt-2 font-display text-2xl font-bold text-purple-900">{v as React.ReactNode}</p><p className="text-sm text-ink-500">{l as string}</p></Card>;
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Performance by category</CardTitle><CardDescription>Average score across all attempts.</CardDescription></CardHeader>
          <CardContent>
            {attempted.length ? (
              <>
                <div className="h-64" role="img" aria-label="Average score by category">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categories.map((x) => ({ name: x.name.split(' ')[0], average: x.average ?? 0 }))} margin={{ left: -20 }}>
                      <CartesianGrid stroke="#EAE4F4" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                      <Tooltip formatter={(v) => [`${v}%`, 'Average']} contentStyle={{ borderRadius: 12 }} />
                      <Bar dataKey="average" radius={[8, 8, 0, 0]}>{categories.map((x, i) => <Cell key={i} fill={x === weakest ? '#E9A5B1' : x === strongest ? '#F2B84B' : '#6B5496'} />)}</Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {strongest && <p className="flex items-center gap-2 rounded-xl bg-gold-50 p-3 text-sm"><TrendingUp className="size-4 text-gold-600" /> Strongest: <strong>{strongest.name}</strong> ({Math.round(strongest.average ?? 0)}%)</p>}
                  {weakest && weakest !== strongest && <p className="flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-sm"><TrendingDown className="size-4 text-rose-500" /> Needs practice: <strong>{weakest.name}</strong> ({Math.round(weakest.average ?? 0)}%)</p>}
                </div>
              </>
            ) : <EmptyState title="No quizzes yet" body="Category performance appears once your child completes a quiz." />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Parental controls</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <Field label="Age group" htmlFor="child-age">
              <Select id="child-age" value={c.age_group_id ?? ''} onChange={(e) => upd.mutate({ age_group_id: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Not set</option>
                {ages.data?.filter((g) => g.is_active).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
            </Field>
            <label className="flex items-center justify-between gap-3 text-sm"><span><span className="font-semibold text-purple-900">Show on leaderboards</span><span className="block text-ink-500">Nickname only</span></span>
              <Switch checked={c.leaderboard_visible} onCheckedChange={(v) => upd.mutate({ leaderboard_visible: v })} aria-label="Show on leaderboards" /></label>
            {c.status === 'paused'
              ? <Button className="w-full" variant="gold" onClick={() => upd.mutate({ status: 'active' })} loading={upd.isPending}><PlayCircle /> Resume learning</Button>
              : <Button className="w-full" variant="outline" onClick={() => upd.mutate({ status: 'paused' })} loading={upd.isPending}><PauseCircle /> Pause learning</Button>}
            <div className="space-y-2 border-t border-purple-50 pt-4">
              <Button className="w-full" variant="ghost" onClick={() => setConfirm('unlink')}><Link2Off /> Unlink account</Button>
              <Button className="w-full" variant="danger" onClick={() => setConfirm('delete')}><Trash2 /> Delete child's account</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Learning history</CardTitle></CardHeader>
          <CardContent>
            {history.length ? (
              <ul className="divide-y divide-purple-50">
                {history.map((h) => (
                  <li key={h.attempt_id}><Link to={`/parent/attempt/${h.attempt_id}`} className="flex items-center gap-3 py-3 hover:bg-mist">
                    <span className={cn('grid size-11 place-items-center rounded-xl text-sm font-bold', h.passed ? 'bg-gold-100 text-gold-700' : 'bg-rose-50 text-rose-600')}>{Math.round(h.percentage)}%</span>
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold text-purple-900">{h.title}</p><p className="text-xs text-ink-500">{h.category_name} · {formatDate(h.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {formatDuration(h.time_taken_seconds)}</p></div>
                    <Badge tone="gold">+{h.points_earned}</Badge>
                  </Link></li>
                ))}
              </ul>
            ) : <p className="py-6 text-center text-sm text-ink-500">No quizzes completed yet.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Badges earned</CardTitle></CardHeader>
          <CardContent>
            {badges.length ? <ul className="space-y-3">{badges.map((b) => <li key={b.name} className="flex items-center gap-3 text-sm"><span className="grid size-9 place-items-center rounded-xl bg-gold-100 text-gold-700"><DynamicIcon name={b.icon} className="size-4" /></span><span className="flex-1 font-semibold text-purple-900">{b.name}</span><span className="text-xs text-ink-400">{formatDate(b.awarded_at)}</span></li>)}</ul>
              : <p className="text-sm text-ink-500">No badges yet.</p>}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!confirm} onOpenChange={(o) => { if (!o) { setConfirm(null); setTyped(''); } }}>
        <DialogContent title={confirm === 'delete' ? `Delete ${c.display_name}'s account?` : `Unlink ${c.display_name}?`}
          description={confirm === 'delete' ? 'This permanently deletes the account, quiz history, points and badges. This cannot be undone.' : 'You will no longer see their progress. They can give you a new code to link again.'}>
          {confirm === 'delete' && <Field label="Type DELETE to confirm" htmlFor="del-child"><Input id="del-child" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>}
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant="danger" disabled={confirm === 'delete' && typed !== 'DELETE'} loading={destructive.isPending} onClick={() => destructive.mutate(confirm!)}>{confirm === 'delete' ? 'Delete forever' : 'Unlink'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
