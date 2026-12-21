import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, MoreHorizontal, Search, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { Badge, Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useAuth } from '@/features/auth/AuthProvider';
import { friendlyError } from '@/lib/errors';
import { formatDate, relativeTime } from '@/lib/utils';
import { rpc } from '@/features/student/api';
import { StatusBadge, Td, Th } from './shared';

type Row = { id: string; email: string; display_name: string; nickname: string; account_type: string; status: string; roles: string[]; total_points: number; email_confirmed: boolean; last_sign_in_at: string | null; created_at: string; parental_consent: string };
const PAGE = 25;

export default function UsersPage() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState({ account_type: '', status: '', role: '' });
  const [page, setPage] = useState(0);
  const [confirm, setConfirm] = useState<{ title: string; body: string; run: () => Promise<unknown> } | null>(null);
  useEffect(() => { const t = setTimeout(() => { setDebounced(search); setPage(0); }, 300); return () => clearTimeout(t); }, [search]);

  const q = useQuery({
    queryKey: ['admin', 'users', debounced, filters, page],
    placeholderData: keepPreviousData,
    queryFn: () => rpc<{ total: number; rows: Row[] }>('admin_list_users', { p_search: debounced, p_account_type: filters.account_type, p_status: filters.status, p_role: filters.role, p_limit: PAGE, p_offset: page * PAGE }),
  });
  const act = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { toast.success('Updated'); qc.invalidateQueries({ queryKey: ['admin', 'users'] }); setConfirm(null); },
    onError: (e) => { toast.error(friendlyError(e)); setConfirm(null); },
  });
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE)) : 1;

  return (
    <>
      <PageHeader eyebrow="Administration" title="Users" subtitle={q.data ? `${q.data.total} matching accounts` : undefined} />
      <div className="mb-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="relative"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input aria-label="Search users" placeholder="Search name, nickname or email…" className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select aria-label="Account type" value={filters.account_type} onChange={(e) => { setFilters({ ...filters, account_type: e.target.value }); setPage(0); }}><option value="">All types</option><option value="student">Learners</option><option value="parent">Parents</option></Select>
        <Select aria-label="Status" value={filters.status} onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(0); }}><option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="paused">Paused by parent</option></Select>
        <Select aria-label="Role" value={filters.role} onChange={(e) => { setFilters({ ...filters, role: e.target.value }); setPage(0); }}><option value="">Any role</option><option value="admin">Admins</option><option value="reviewer">Reviewers</option></Select>
      </div>
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending && <Skeleton className="h-96" />}
      {q.data && q.data.rows.length === 0 && <EmptyState title="No users found" />}
      {q.data && q.data.rows.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-purple-50 bg-mist"><tr><Th>User</Th><Th>Type</Th><Th>Roles</Th><Th>Status</Th><Th>Points</Th><Th>Last sign-in</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody className="divide-y divide-purple-50">
              {q.data.rows.map((u) => {
                const self = u.id === profile?.id;
                return (
                  <tr key={u.id} className="hover:bg-mist/60">
                    <Td><p className="font-semibold text-purple-900">{u.display_name} {self && <span className="text-xs text-ink-400">(you)</span>}</p><p className="text-xs text-ink-500">{u.email} · {u.nickname}</p>{!u.email_confirmed && <Badge tone="pink" className="mt-1">email unverified</Badge>}</Td>
                    <Td className="capitalize">{u.account_type}</Td>
                    <Td><div className="flex flex-wrap gap-1">{u.roles.filter((r) => r === 'admin' || r === 'reviewer').map((r) => <Badge key={r} tone={r === 'admin' ? 'purple' : 'gold'}>{r}</Badge>)}</div></Td>
                    <Td><StatusBadge s={u.status} /></Td>
                    <Td>{u.total_points}</Td>
                    <Td className="text-ink-500" ><span title={u.last_sign_in_at ?? ''}>{relativeTime(u.last_sign_in_at)}</span><p className="text-xs text-ink-400">joined {formatDate(u.created_at)}</p></Td>
                    <Td>
                      {!self && (
                        <Dropdown.Root>
                          <Dropdown.Trigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${u.display_name}`}><MoreHorizontal /></Button></Dropdown.Trigger>
                          <Dropdown.Portal>
                            <Dropdown.Content align="end" className="z-50 min-w-52 rounded-2xl border border-purple-100 bg-white p-1.5 shadow-lift">
                              {u.status === 'suspended'
                                ? <Item icon={UserCheck} onSelect={() => setConfirm({ title: `Reactivate ${u.display_name}?`, body: 'They will be able to sign in again.', run: () => rpc('admin_set_user_status', { p_user: u.id, p_status: 'active' }) })}>Reactivate account</Item>
                                : <Item icon={UserX} onSelect={() => setConfirm({ title: `Suspend ${u.display_name}?`, body: 'They will be signed out and unable to sign in until reactivated.', run: () => rpc('admin_set_user_status', { p_user: u.id, p_status: 'suspended' }) })}>Suspend account</Item>}
                              {(['reviewer', 'admin'] as const).map((role) => u.roles.includes(role)
                                ? <Item key={role} icon={ShieldOff} onSelect={() => setConfirm({ title: `Remove ${role} role?`, body: `${u.display_name} will lose ${role} access.`, run: () => rpc('admin_set_role', { p_user: u.id, p_role: role, p_grant: false }) })}>Remove {role}</Item>
                                : <Item key={role} icon={ShieldCheck} onSelect={() => setConfirm({ title: `Make ${u.display_name} ${role === 'admin' ? 'an admin' : 'a reviewer'}?`, body: role === 'admin' ? 'Admins have full control of content, users and settings.' : 'Reviewers can read all questions and approve them for publication.', run: () => rpc('admin_set_role', { p_user: u.id, p_role: role, p_grant: true }) })}>Make {role}</Item>)}
                            </Dropdown.Content>
                          </Dropdown.Portal>
                        </Dropdown.Root>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-purple-50 px-4 py-3 text-sm">
            <span className="text-ink-500">Page {page + 1} of {pages}</span>
            <div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft /></Button><Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight /></Button></div>
          </div>
        </Card>
      )}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent title={confirm?.title ?? ''} description={confirm?.body}>
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button><Button loading={act.isPending} onClick={() => confirm && act.mutate(confirm.run)}>Confirm</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Item({ icon: Icon, children, onSelect }: { icon: typeof UserX; children: React.ReactNode; onSelect: () => void }) {
  return <Dropdown.Item onSelect={onSelect} className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-700 outline-none data-[highlighted]:bg-purple-50"><Icon className="size-4 text-purple-500" /> {children}</Dropdown.Item>;
}
