import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Search, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAuth } from '@/features/auth/AuthProvider';
import { DIFFICULTIES, difficultyLabel, formatDate, QUESTION_TYPE_LABELS } from '@/lib/utils';
import { StatusBadge, Td, Th, useAdminCategories } from './shared';

const PAGE = 25;
const STATUSES = ['draft', 'under_review', 'approved', 'published', 'archived'] as const;

export default function QuestionsPage() {
  const { isAdmin } = useAuth();
  const cats = useAdminCategories();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const category = params.get('category') ?? '';
  const type = params.get('type') ?? '';
  const difficulty = params.get('difficulty') ?? '';
  const page = Number(params.get('page') ?? 0);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const update = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setParams(n, { replace: true }); };
  useEffect(() => { const t = setTimeout(() => { if (search !== (params.get('q') ?? '')) update('q', search); }, 300); return () => clearTimeout(t); });

  const qText = params.get('q') ?? '';
  const q = useQuery({
    queryKey: ['admin', 'questions', status, category, type, difficulty, qText, page], placeholderData: keepPreviousData,
    queryFn: async () => {
      let query = supabase.from('questions').select('id, prompt, type, status, difficulty, updated_at, categories(name)', { count: 'exact' }).order('updated_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (status) query = query.eq('status', status as 'draft');
      if (category) query = query.eq('category_id', category);
      if (type) query = query.eq('type', type as 'matching');
      if (difficulty) query = query.eq('difficulty', difficulty as 'easy');
      if (qText) query = query.ilike('prompt', `%${qText.replace(/[%_]/g, '')}%`);
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
  });
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE)) : 1;

  return (
    <>
      <PageHeader eyebrow="Content" title="Question bank" subtitle={q.data ? `${q.data.total} questions` : undefined}
        action={isAdmin && <div className="flex gap-2"><Button asChild variant="outline"><Link to="/admin/import"><Upload /> Import CSV</Link></Button><Button asChild><Link to="/admin/questions/new"><Plus /> New question</Link></Button></div>} />
      <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {['', ...STATUSES].map((s) => (
          <button key={s} role="tab" aria-selected={status === s} onClick={() => update('status', s)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${status === s ? 'bg-royal text-white' : 'bg-white text-ink-600 ring-1 ring-purple-100 hover:bg-mist'}`}>{s ? s.replace('_', ' ') : 'All'}</button>
        ))}
      </div>
      <div className="mb-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="relative"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input aria-label="Search questions" className="pl-10" placeholder="Search prompts…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select aria-label="Category" value={category} onChange={(e) => update('category', e.target.value)}><option value="">All categories</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label="Question type" value={type} onChange={(e) => update('type', e.target.value)}><option value="">All types</option>{Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select aria-label="Difficulty" value={difficulty} onChange={(e) => update('difficulty', e.target.value)}><option value="">Any difficulty</option>{DIFFICULTIES.map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}</Select>
      </div>
      {q.isPending && <Skeleton className="h-96" />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && q.data.rows.length === 0 && <EmptyState title="No questions match these filters" />}
      {q.data && q.data.rows.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-mist"><tr><Th>Question</Th><Th>Category</Th><Th>Type</Th><Th>Difficulty</Th><Th>Status</Th><Th>Updated</Th></tr></thead>
            <tbody className="divide-y divide-purple-50">
              {q.data.rows.map((r) => (
                <tr key={r.id} className="hover:bg-mist/60">
                  <Td className="max-w-md"><Link to={`/admin/questions/${r.id}`} className="line-clamp-2 font-medium text-purple-900 hover:underline">{r.prompt}</Link></Td>
                  <Td>{(r.categories as { name: string } | null)?.name}</Td>
                  <Td className="whitespace-nowrap">{QUESTION_TYPE_LABELS[r.type]}</Td>
                  <Td>{difficultyLabel(r.difficulty)}</Td>
                  <Td><StatusBadge s={r.status} /></Td>
                  <Td className="text-ink-500">{formatDate(r.updated_at)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-purple-50 px-4 py-3 text-sm">
            <span className="text-ink-500">Page {page + 1} of {pages}</span>
            <div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => update('page', String(page - 1))} aria-label="Previous page"><ChevronLeft /></Button><Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => update('page', String(page + 1))} aria-label="Next page"><ChevronRight /></Button></div>
          </div>
        </Card>
      )}
    </>
  );
}
