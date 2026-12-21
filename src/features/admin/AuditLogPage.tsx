import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { ErrorState } from '@/components/ui/states';
import { formatDate } from '@/lib/utils';
import { Td, Th } from './shared';

const PAGE = 30;
export default function AuditLogPage() {
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ['admin', 'audit', page], placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error, count } = await supabase.from('audit_logs').select('*, profiles(display_name)', { count: 'exact' }).order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw error;
      return { rows: data, total: count ?? 0 };
    },
  });
  return (
    <>
      <PageHeader eyebrow="Administration" title="Audit log" subtitle="Sensitive administrative actions are recorded automatically." />
      {q.isError && <ErrorState error={q.error} />}
      {q.isPending && <Skeleton className="h-96" />}
      {q.data && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-mist"><tr><Th>When</Th><Th>Who</Th><Th>Action</Th><Th>Entity</Th><Th>Details</Th></tr></thead>
            <tbody className="divide-y divide-purple-50">
              {q.data.rows.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap text-ink-500">{formatDate(r.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Td>
                  <Td>{(r.profiles as { display_name: string } | null)?.display_name ?? 'System'}</Td>
                  <Td className="font-semibold text-purple-900">{r.action.replace(/_/g, ' ')}</Td>
                  <Td>{r.entity}</Td>
                  <Td><code className="line-clamp-2 max-w-md break-all text-xs text-ink-500">{JSON.stringify((r.details as Record<string, unknown>).new ? { title: ((r.details as any).new.title ?? (r.details as any).new.name ?? (r.details as any).new.prompt ?? (r.details as any).new.key), status: (r.details as any).new.status } : r.details)}</code></Td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-purple-50 px-4 py-3 text-sm">
            <span className="text-ink-500">{q.data.total} entries</span>
            <div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft /></Button><Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= q.data.total} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight /></Button></div>
          </div>
        </Card>
      )}
    </>
  );
}
