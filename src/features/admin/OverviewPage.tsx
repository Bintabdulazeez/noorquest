import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, BookOpen, ClipboardCheck, FileQuestion, GraduationCap, Percent, Users, ListChecks } from 'lucide-react';
import { PageHeader } from '@/components/layout/AppShell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils';
import { rpc } from '@/features/student/api';

type Overview = { users_total: number; students: number; parents: number; active_students_7d: number; quizzes_total: number; quizzes_published: number; questions_total: number; questions_pending_review: number; attempts_total: number; attempts_submitted: number; average_score: number | null; category_performance: { name: string; attempts: number; average: number | null }[]; trend: { date: string; attempts: number; average: number }[] };

export default function OverviewPage() {
  const q = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => rpc<Overview>('admin_overview') });
  if (q.isPending) return <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;
  const stats = [
    { icon: Users, label: 'Registered users', value: d.users_total, sub: `${d.students} learners · ${d.parents} parents` },
    { icon: Activity, label: 'Active learners (7 days)', value: d.active_students_7d },
    { icon: BookOpen, label: 'Quizzes', value: d.quizzes_total, sub: `${d.quizzes_published} published` },
    { icon: FileQuestion, label: 'Questions', value: d.questions_total },
    { icon: ListChecks, label: 'Quiz attempts', value: d.attempts_total, sub: `${d.attempts_submitted} completed` },
    { icon: Percent, label: 'Average score', value: d.average_score != null ? `${d.average_score}%` : '—' },
    { icon: ClipboardCheck, label: 'Awaiting review', value: d.questions_pending_review, link: '/admin/questions?status=under_review' },
    { icon: GraduationCap, label: 'Completion rate', value: d.attempts_total ? `${Math.round((d.attempts_submitted / d.attempts_total) * 100)}%` : '—' },
  ];
  return (
    <>
      <PageHeader eyebrow="Administration" title="Platform overview" action={<Button asChild variant="outline"><Link to="/admin/reports">Detailed reports</Link></Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => {
          const inner = (<><s.icon className="size-5 text-purple-500" /><p className="mt-2 font-display text-2xl font-bold text-purple-900">{s.value}</p><p className="text-sm text-ink-500">{s.label}</p>{s.sub && <p className="text-xs text-ink-400">{s.sub}</p>}</>);
          return s.link ? <Link key={s.label} to={s.link} className="rounded-2xl border border-gold-200 bg-gold-50 p-5 shadow-soft hover:shadow-lift">{inner}</Link> : <Card key={s.label} className="p-5">{inner}</Card>;
        })}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Category performance</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.category_performance.map((c) => ({ ...c, short: c.name.split(' ')[0], average: c.average ?? 0 }))} margin={{ left: -20 }}>
                <CartesianGrid stroke="#EAE4F4" vertical={false} />
                <XAxis dataKey="short" tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v, n) => [n === 'average' ? `${v}%` : v, n === 'average' ? 'Average score' : 'Attempts']} contentStyle={{ borderRadius: 12 }} />
                <Bar dataKey="average" fill="#30204F" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Completed quizzes (30 days)</CardTitle></CardHeader>
          <CardContent className="h-72">
            {d.trend.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d.trend.map((t) => ({ ...t, label: formatDate(t.date) }))} margin={{ left: -20 }}>
                  <CartesianGrid stroke="#EAE4F4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12 }} />
                  <Area type="monotone" dataKey="attempts" stroke="#E09D24" fill="#F2B84B" fillOpacity={0.3} strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            ) : <EmptyState title="No activity yet" />}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
