import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Papa from 'papaparse';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Download, FileUp, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/form';
import { QUESTION_TYPE_LABELS } from '@/lib/utils';
import { CSV_COLUMNS, CSV_TEMPLATE, parseRow, type QuestionPayload } from './csv';
import { Td, Th, useAdminCategories } from './shared';

type Parsed = { line: number; raw: Record<string, string>; result: ReturnType<typeof parseRow> };

export default function ImportPage() {
  const cats = useAdminCategories();
  const qc = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<Parsed[]>([]);
  const [quizId, setQuizId] = useState('');
  const [done, setDone] = useState<number | null>(null);
  const catMap = useMemo(() => new Map((cats.data ?? []).map((c) => [c.slug, c.id])), [cats.data]);
  const quizzes = useQuery({ queryKey: ['admin', 'quiz-options'], queryFn: async () => { const { data, error } = await supabase.from('quizzes').select('id, title').neq('status', 'archived').order('title'); if (error) throw error; return data; } });

  function onFile(file?: File) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('CSV files must be 2 MB or smaller.'); return; }
    setFileName(file.name); setDone(null);
    Papa.parse<Record<string, string>>(file, {
      header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim().toLowerCase(),
      complete: (res) => {
        const missing = ['type', 'prompt', 'options', 'explanation', 'category_slug'].filter((c) => !res.meta.fields?.includes(c));
        if (missing.length) { toast.error(`Missing columns: ${missing.join(', ')}`); setRows([]); return; }
        if (res.data.length > 500) { toast.error('Import at most 500 rows at a time.'); setRows([]); return; }
        setRows(res.data.map((raw, i) => ({ line: i + 2, raw, result: parseRow(raw, catMap) })));
      },
      error: (e) => toast.error(e.message),
    });
  }
  const valid = rows.filter((r) => r.result.ok);
  const invalid = rows.length - valid.length;
  const run = useMutation({
    mutationFn: () => supabaseImport(valid.map((r) => (r.result as { ok: true; payload: QuestionPayload }).payload), quizId || null),
    onSuccess: (n) => { setDone(n); setRows([]); setFileName(''); toast.success(`Imported ${n} questions`); qc.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'noor-quest-questions-template.csv' });
    a.click(); URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader eyebrow="Content" title="Import questions" subtitle="Upload a CSV to add many questions at once. Every row is validated before anything is saved." />
      <div className="grid gap-6 xl:grid-cols-[2fr_3fr]">
        <Card><CardHeader><CardTitle>1. Prepare your file</CardTitle><CardDescription>Columns: {CSV_COLUMNS.join(', ')}</CardDescription></CardHeader>
          <CardContent className="space-y-3 text-sm text-ink-600">
            <ul className="ml-4 list-disc space-y-1">
              <li><strong>options</strong> are separated by <code>|</code>. For matching use <code>left=right</code>.</li>
              <li><strong>correct</strong> lists option numbers (1-based) or exact text, separated by <code>|</code>. Leave empty for fill-in-the-blank (all options are accepted answers) and matching.</li>
              <li><strong>category_slug</strong>: {cats.data?.map((c) => c.slug).join(', ')}</li>
              <li><strong>status</strong> may be <code>draft</code> or <code>under_review</code>. Imported questions must still be approved by a reviewer.</li>
              <li>Always include a genuine <strong>reference</strong>; questions without one cannot be approved.</li>
            </ul>
            <Button variant="outline" onClick={downloadTemplate}><Download /> Download template</Button>
          </CardContent>
        </Card>
        <Card><CardHeader><CardTitle>2. Upload & check</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-purple-200 bg-mist p-8 text-center hover:border-purple-400">
              <FileUp className="size-8 text-purple-500" /><span className="font-semibold text-purple-900">{fileName || 'Choose a CSV file'}</span><span className="text-xs text-ink-500">UTF-8 CSV, up to 500 rows</span>
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <Field label="Also add imported questions to a quiz (optional)" htmlFor="imp-quiz"><Select id="imp-quiz" value={quizId} onChange={(e) => setQuizId(e.target.value)}><option value="">— don't add to a quiz —</option>{quizzes.data?.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}</Select></Field>
            {done != null && <p className="flex items-center gap-2 rounded-2xl bg-gold-50 p-3 text-sm font-semibold text-purple-900"><CheckCircle2 className="size-5 text-gold-600" /> {done} questions imported. <Link to="/admin/questions?status=under_review" className="underline">Review them</Link></p>}
            {rows.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm"><strong>{valid.length}</strong> ready · <strong className={invalid ? 'text-rose-600' : ''}>{invalid}</strong> with problems</p>
                <Button disabled={!valid.length || invalid > 0} loading={run.isPending} onClick={() => run.mutate()}>Import {valid.length} questions</Button>
              </div>
            )}
            {invalid > 0 && <p className="text-sm text-rose-600">Fix the highlighted rows and upload again — nothing is imported while there are errors.</p>}
          </CardContent>
        </Card>
      </div>
      {rows.length > 0 && (
        <Card className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-mist"><tr><Th>Line</Th><Th>Type</Th><Th>Prompt</Th><Th>Result</Th></tr></thead>
            <tbody className="divide-y divide-purple-50">
              {rows.map((r) => (
                <tr key={r.line} className={r.result.ok ? '' : 'bg-rose-50/60'}>
                  <Td>{r.line}</Td><Td>{QUESTION_TYPE_LABELS[r.raw.type] ?? r.raw.type}</Td><Td className="max-w-md"><span className="line-clamp-2">{r.raw.prompt}</span></Td>
                  <Td>{r.result.ok ? <span className="flex items-center gap-1 text-purple-700"><CheckCircle2 className="size-4 text-gold-600" /> OK</span> : <span className="flex items-start gap-1 text-rose-700"><XCircle className="mt-0.5 size-4 shrink-0" /> {r.result.errors.join('; ')}</span>}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}

async function supabaseImport(payloads: QuestionPayload[], quizId: string | null) {
  const { data, error } = await supabase.rpc('admin_import_questions', { p_rows: payloads as never, p_quiz_id: quizId ?? undefined });
  if (error) throw error;
  return (data as { imported: number }).imported;
}
