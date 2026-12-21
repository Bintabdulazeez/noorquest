import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { DifficultyBadge } from '@/features/student/shared';
import { formatDate } from '@/lib/utils';
import { StatusBadge, Td, Th, useAdminCategories } from './shared';

export default function QuizzesPage() {
  const cats = useAdminCategories();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const q = useQuery({
    queryKey: ['admin', 'quizzes', category, status], placeholderData: keepPreviousData,
    queryFn: async () => {
      let query = supabase.from('quizzes').select('id, title, difficulty, status, mode, updated_at, category_id, categories(name), quiz_questions(count)').order('updated_at', { ascending: false }).limit(500);
      if (category) query = query.eq('category_id', category);
      if (status) query = query.eq('status', status as 'draft');
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
  const rows = useMemo(() => (q.data ?? []).filter((r) => r.title.toLowerCase().includes(search.toLowerCase())), [q.data, search]);
  return (
    <>
      <PageHeader eyebrow="Content" title="Quizzes" action={<Button asChild><Link to="/admin/quizzes/new"><Plus /> New quiz</Link></Button>} />
      <div className="mb-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
        <div className="relative"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input aria-label="Search quizzes" className="pl-10" placeholder="Search by title…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select>
      </div>
      {q.isPending && <Skeleton className="h-96" />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && rows.length === 0 && <EmptyState title="No quizzes match" action={<Button asChild><Link to="/admin/quizzes/new">Create a quiz</Link></Button>} />}
      {rows.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-mist"><tr><Th>Title</Th><Th>Category</Th><Th>Difficulty</Th><Th>Questions</Th><Th>Status</Th><Th>Updated</Th></tr></thead>
            <tbody className="divide-y divide-purple-50">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-mist/60">
                  <Td><Link to={`/admin/quizzes/${r.id}`} className="font-semibold text-purple-900 hover:underline">{r.title}</Link>{r.mode === 'practice' && <span className="ml-2 text-xs text-ink-400">practice</span>}</Td>
                  <Td>{(r.categories as { name: string } | null)?.name}</Td>
                  <Td><DifficultyBadge d={r.difficulty} /></Td>
                  <Td>{(r.quiz_questions as unknown as { count: number }[])[0]?.count ?? 0}</Td>
                  <Td><StatusBadge s={r.status} /></Td>
                  <Td className="text-ink-500">{formatDate(r.updated_at)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
