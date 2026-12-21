import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/layout/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { formatDate } from '@/lib/utils';
import { rpc } from '@/features/student/api';
import { Td, Th } from './shared';

type Reports = {
  quiz_completion: { quiz_id: string; title: string; category: string; started: number; submitted: number; completion_rate: number | null; average: number | null; pass_rate: number | null }[];
  missed_questions: { question_id: string; prompt: string; answered: number; missed: number; miss_rate: number }[];
  top_students: { nickname: string; display_name: string; points: number; quizzes: number; average: number | null }[];
  struggling_students: { nickname: string; display_name: string; average: number; quizzes: number }[];
  trends: { date: string; attempts: number; learners: number; average: number }[];
};

export default function ReportsPage() {
  const q = useQuery({ queryKey: ['admin', 'reports'], queryFn: () => rpc<Reports>('admin_reports') });
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;
  return (
    <>
      <PageHeader eyebrow="Administration" title="Reports & analytics" />
      <Card className="mb-6">
        <CardHeader><CardTitle>Learning trends (60 days)</CardTitle></CardHeader>
        <CardContent className="h-72">
          {d.trends.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={d.trends.map((t) => ({ ...t, label: formatDate(t.date) }))} margin={{ left: -20 }}>
                <CartesianGrid stroke="#EAE4F4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#6F6782' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12 }} />
                <Legend />
                <Line type="monotone" dataKey="attempts" name="Completed quizzes" stroke="#30204F" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="learners" name="Active learners" stroke="#E09D24" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="average" name="Average score %" stroke="#C95C73" strokeWidth={2} dot={false} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyState title="No data yet" />}
        </CardContent>
      </Card>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-x-auto">
          <CardHeader><CardTitle>Quiz completion</CardTitle><CardDescription>Started vs. submitted attempts</CardDescription></CardHeader>
          <table className="w-full min-w-[560px]"><thead className="bg-mist"><tr><Th>Quiz</Th><Th>Started</Th><Th>Completion</Th><Th>Average</Th><Th>Pass rate</Th></tr></thead>
            <tbody className="divide-y divide-purple-50">{d.quiz_completion.map((r) => <tr key={r.quiz_id}><Td><p className="font-semibold text-purple-900">{r.title}</p><p className="text-xs text-ink-500">{r.category}</p></Td><Td>{r.started}</Td><Td>{r.completion_rate != null ? `${r.completion_rate}%` : '—'}</Td><Td>{r.average != null ? `${r.average}%` : '—'}</Td><Td>{r.pass_rate != null ? `${r.pass_rate}%` : '—'}</Td></tr>)}</tbody></table>
        </Card>
        <Card className="overflow-x-auto">
          <CardHeader><CardTitle>Frequently missed questions</CardTitle><CardDescription>Candidates for clearer wording or extra teaching</CardDescription></CardHeader>
          {d.missed_questions.length ? (
            <table className="w-full min-w-[480px]"><thead className="bg-mist"><tr><Th>Question</Th><Th>Answered</Th><Th>Missed</Th></tr></thead>
              <tbody className="divide-y divide-purple-50">{d.missed_questions.map((r) => <tr key={r.question_id}><Td className="max-w-sm">{r.prompt}</Td><Td>{r.answered}</Td><Td><span className="font-semibold text-rose-600">{r.miss_rate}%</span></Td></tr>)}</tbody></table>
          ) : <CardContent><EmptyState title="No data yet" /></CardContent>}
        </Card>
        <Card className="overflow-x-auto">
          <CardHeader><CardTitle>Top learners</CardTitle></CardHeader>
          <table className="w-full"><thead className="bg-mist"><tr><Th>Learner</Th><Th>Points</Th><Th>Quizzes</Th><Th>Average</Th></tr></thead>
            <tbody className="divide-y divide-purple-50">{d.top_students.map((r) => <tr key={r.nickname}><Td><p className="font-semibold">{r.display_name}</p><p className="text-xs text-ink-500">{r.nickname}</p></Td><Td>{r.points}</Td><Td>{r.quizzes}</Td><Td>{r.average != null ? `${r.average}%` : '—'}</Td></tr>)}</tbody></table>
        </Card>
        <Card className="overflow-x-auto">
          <CardHeader><CardTitle>Learners who may need support</CardTitle><CardDescription>Average below 50% across 2+ quizzes</CardDescription></CardHeader>
          {d.struggling_students.length ? (
            <table className="w-full"><thead className="bg-mist"><tr><Th>Learner</Th><Th>Quizzes</Th><Th>Average</Th></tr></thead>
              <tbody className="divide-y divide-purple-50">{d.struggling_students.map((r) => <tr key={r.nickname}><Td><p className="font-semibold">{r.display_name}</p><p className="text-xs text-ink-500">{r.nickname}</p></Td><Td>{r.quizzes}</Td><Td>{r.average}%</Td></tr>)}</tbody></table>
          ) : <CardContent><p className="text-sm text-ink-500">No learners currently match.</p></CardContent>}
        </Card>
      </div>
    </>
  );
}
