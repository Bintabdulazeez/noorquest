import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Clock, ListChecks, Timer } from 'lucide-react';
import { DynamicIcon, accentOf } from '@/components/brand/icons';
import { Card } from '@/components/ui/card';
import { Badge, Progress, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/form';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { PageHeader } from '@/components/layout/AppShell';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn, DIFFICULTIES, difficultyLabel } from '@/lib/utils';
import { useAgeGroups, useCategories, useCategory } from './api';
import { DifficultyBadge } from './shared';

export function CategoriesPage() {
  const q = useCategories();
  return (
    <>
      <PageHeader eyebrow="Explore" title="Learning categories" subtitle="Choose a path. Every category has quizzes for different ages and levels." />
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {q.isPending && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-60" />)}
        {q.data?.map((c, i) => {
          const a = accentOf(c.accent);
          const pct = c.quiz_count ? Math.round((c.completed_count / c.quiz_count) * 100) : 0;
          return (
            <motion.div key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Link to={`/app/categories/${c.slug}`} className="group flex h-full flex-col rounded-3xl border border-purple-100 bg-white p-6 shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift">
                <div className="flex items-start justify-between">
                  <span className={cn('grid size-14 place-items-center rounded-2xl', a.bg, a.text)}><DynamicIcon name={c.icon} className="size-7" /></span>
                  {pct === 100 && c.quiz_count > 0 && <Badge tone="gold"><CheckCircle2 /> Complete</Badge>}
                </div>
                <h2 className="mt-4 text-xl font-semibold group-hover:text-royal">{c.name}</h2>
                <p className="mt-2 line-clamp-2 flex-1 text-sm text-ink-600">{c.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">{c.difficulties.map((d) => <DifficultyBadge key={d} d={d} />)}</div>
                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs font-semibold text-ink-500"><span>{c.completed_count} of {c.quiz_count} quizzes done</span><span>{pct}%</span></div>
                  <Progress value={pct} label={`${c.name} completion`} className="h-2" />
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}

export function CategoryPage() {
  const { slug = '' } = useParams();
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = useCategory(slug);
  const ages = useAgeGroups();
  const diff = params.get('difficulty') ?? '';
  const sub = params.get('topic') ?? '';
  const age = params.get('age') ?? (profile?.age_group_id ? String(profile.age_group_id) : '');
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data.category) return <EmptyState title="Category not found" action={<Link className="font-semibold text-purple-700 underline" to="/app/categories">Back to categories</Link>} />;
  const c = q.data.category;
  const a = accentOf(c.accent);
  const quizzes = q.data.quizzes.filter((z) => (!diff || z.difficulty === diff) && (!sub || z.subcategory_id === sub) && (!age || z.age_group_ids.length === 0 || z.age_group_ids.includes(Number(age))));
  const recommended = quizzes.filter((z) => !z.passed).slice(0, 1)[0];

  return (
    <>
      <Link to="/app/categories" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-purple-700 hover:underline"><ArrowLeft className="size-4" /> All categories</Link>
      <section className={cn('relative overflow-hidden rounded-3xl p-6 sm:p-8', a.bg, a.text)}>
        <div className="absolute inset-0 pattern-stars opacity-60" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="grid size-16 place-items-center rounded-2xl bg-white/20"><DynamicIcon name={c.icon} className="size-8" /></span>
          <div className="min-w-0 flex-1"><h1 className={cn('text-3xl font-bold', a.text)}>{c.name}</h1><p className="mt-2 max-w-2xl opacity-90">{c.description}</p></div>
        </div>
      </section>

      <div className="mt-6 grid gap-3 sm:grid-cols-3" role="group" aria-label="Filter quizzes">
        <Select aria-label="Topic" value={sub} onChange={(e) => set('topic', e.target.value)}>
          <option value="">All topics</option>
          {q.data.subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select aria-label="Difficulty" value={diff} onChange={(e) => set('difficulty', e.target.value)}>
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}
        </Select>
        <Select aria-label="Age group" value={age} onChange={(e) => set('age', e.target.value)}>
          <option value="">All ages</option>
          {ages.data?.filter((g) => g.is_active).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </Select>
      </div>

      {quizzes.length === 0 ? (
        <EmptyState className="mt-6" icon={ListChecks} title="No quizzes match these filters" body="Try another difficulty or age group — you can learn at any level." />
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {quizzes.map((z) => (
            <li key={z.id}>
              <Card className={cn('flex h-full flex-col p-5 transition-shadow hover:shadow-lift', recommended?.id === z.id && 'ring-2 ring-gold')}>
                <div className="flex flex-wrap items-center gap-2">
                  <DifficultyBadge d={z.difficulty} />
                  {z.mode === 'practice' && <Badge tone="pink">Practice · instant feedback</Badge>}
                  {recommended?.id === z.id && <Badge tone="gold">Recommended next</Badge>}
                  {z.passed && <Badge tone="purple"><CheckCircle2 /> Passed</Badge>}
                </div>
                <h2 className="mt-3 text-lg font-semibold">{z.title}</h2>
                <p className="mt-1 flex-1 text-sm text-ink-600">{z.description}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-ink-500">
                  <span className="flex items-center gap-1"><ListChecks className="size-3.5" /> {z.question_count} questions</span>
                  <span className="flex items-center gap-1"><Clock className="size-3.5" /> ~{z.estimated_minutes} min</span>
                  {z.time_limit_seconds && <span className="flex items-center gap-1"><Timer className="size-3.5" /> Timed</span>}
                  {z.best_percentage != null && <span>Best: {Math.round(z.best_percentage)}%</span>}
                </div>
                <Link to={`/app/quiz/${z.id}`} className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-royal px-5 text-sm font-semibold text-white hover:bg-purple-700">{z.attempts ? 'Try again' : 'Start quiz'}</Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
