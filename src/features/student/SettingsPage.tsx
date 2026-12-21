import type { TablesUpdate } from '@/lib/database.types';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Copy, KeyRound, Link2, Shield, Trash2, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { cn, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/layout/AppShell';
import { AVATARS, Avatar } from '@/components/brand/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/form';
import { Switch } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useAuth } from '@/features/auth/AuthProvider';
import { rpc, useAgeGroups } from './api';

const PREFS: { key: string; label: string; parentOnly?: boolean }[] = [
  { key: 'daily_challenge', label: 'Daily challenge reminders' },
  { key: 'achievements', label: 'Badge and achievement unlocks' },
  { key: 'milestones', label: 'Learning milestones (levels, streaks, weekly goal)' },
  { key: 'new_quizzes', label: 'New quizzes' },
  { key: 'parent_summaries', label: 'Weekly progress summaries of my children', parentOnly: true },
];

export default function SettingsPage() {
  const { profile, session, refresh, isParent, isStaff } = useAuth();
  const qc = useQueryClient();
  const ages = useAgeGroups();
  const [name, setName] = useState(profile?.display_name ?? '');
  useEffect(() => setName(profile?.display_name ?? ''), [profile?.display_name]);

  const update = useMutation({
    mutationFn: async (patch: TablesUpdate<'profiles'>) => {
      const { error } = await supabase.from('profiles').update(patch).eq('id', profile!.id);
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Saved'); },
    onError: (e) => toast.error(friendlyError(e)),
  });

  if (!profile) return null;
  const prefs = (profile.notification_prefs ?? {}) as Record<string, boolean>;

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your profile, privacy and account." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your public nickname is <strong className="text-purple-800">{profile.nickname}</strong>. Your name is only visible to you{!isParent && ' and your linked parents'}.</CardDescription></CardHeader>
          <CardContent className="space-y-5">
            <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) update.mutate({ display_name: name.trim().slice(0, 40) }); }}>
              <Field label="Display name" htmlFor="dn" className="flex-1"><Input id="dn" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
              <Button type="submit" loading={update.isPending} disabled={!name.trim() || name === profile.display_name}>Save</Button>
            </form>
            <div>
              <p className="text-sm font-semibold text-purple-900">Avatar</p>
              <div role="radiogroup" aria-label="Choose avatar" className="mt-2 flex flex-wrap gap-2">
                {AVATARS.map((a) => (
                  <button key={a} role="radio" aria-checked={profile.avatar === a} aria-label={a} onClick={() => update.mutate({ avatar: a })} className={cn('rounded-2xl p-0.5 ring-2', profile.avatar === a ? 'ring-royal' : 'ring-transparent hover:ring-purple-200')}>
                    <Avatar name={a} size="md" />
                  </button>
                ))}
              </div>
            </div>
            {!isParent && (
              <Field label="Age group" htmlFor="age" hint="Used for recommendations — you can explore any level.">
                <Select id="age" value={profile.age_group_id ?? ''} onChange={(e) => update.mutate({ age_group_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Not set</option>
                  {ages.data?.filter((g) => g.is_active).map((g) => <option key={g.id} value={g.id}>{g.name} · {g.level_label}</option>)}
                </Select>
              </Field>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {!isParent && <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="size-5 text-purple-500" /> Privacy</CardTitle></CardHeader>
            <CardContent>
              <label className="flex items-center justify-between gap-4">
                <span><span className="font-semibold text-purple-900">Show me on leaderboards</span><span className="block text-sm text-ink-500">Only your nickname and avatar are shown.</span></span>
                <Switch checked={profile.leaderboard_visible} onCheckedChange={(v) => update.mutate({ leaderboard_visible: v })} aria-label="Show me on leaderboards" />
              </label>
            </CardContent>
          </Card>}
          <Card>
            <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>In-app notifications you would like to receive.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              {PREFS.filter((p) => !p.parentOnly || isParent).map((p) => (
                <label key={p.key} className="flex items-center justify-between gap-4 text-sm">
                  <span className="text-ink-700">{p.label}</span>
                  <Switch checked={prefs[p.key] !== false} onCheckedChange={(v) => update.mutate({ notification_prefs: { ...prefs, [p.key]: v } })} aria-label={p.label} />
                </label>
              ))}
            </CardContent>
          </Card>
        </div>

        {isStaff ? null : !isParent ? <FamilyCard /> : (
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><Users className="size-5 text-purple-500" /> Family</CardTitle><CardDescription>Link and manage your children from your parent dashboard.</CardDescription></CardHeader>
            <CardContent><Button asChild><Link to="/parent">Open parent dashboard</Link></Button></CardContent></Card>
        )}
        <AccountCard email={session?.user.email ?? ''} />
      </div>
    </>
  );
}

function FamilyCard() {
  const fam = useQuery({ queryKey: ['family'], queryFn: () => rpc<{ parents: { display_name: string; linked_at: string }[]; active_code: { code: string; expires_at: string } | null }>('get_my_family') });
  const qc = useQueryClient();
  const gen = useMutation({ mutationFn: () => rpc('generate_link_code'), onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }), onError: (e) => toast.error(friendlyError(e)) });
  const code = fam.data?.active_code;
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Users className="size-5 text-purple-500" /> Family</CardTitle><CardDescription>Let a parent or guardian follow your progress. Give them this one-time code to enter in their parent account.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        {fam.data?.parents.length ? (
          <ul className="space-y-2">{fam.data.parents.map((p) => <li key={p.display_name + p.linked_at} className="flex items-center gap-2 text-sm"><Link2 className="size-4 text-purple-500" /> Linked with <strong>{p.display_name}</strong> since {formatDate(p.linked_at)}</li>)}</ul>
        ) : <p className="text-sm text-ink-500">No parent linked yet.</p>}
        {code ? (
          <div className="rounded-2xl bg-cream p-4">
            <p className="text-xs font-semibold text-ink-500">Your family link code</p>
            <div className="mt-1 flex items-center gap-3">
              <code data-testid="link-code" className="font-display text-3xl font-bold tracking-[0.2em] text-purple-900">{code.code}</code>
              <Button size="icon" variant="ghost" aria-label="Copy code" onClick={() => { navigator.clipboard?.writeText(code.code); toast.success('Copied'); }}><Copy /></Button>
            </div>
            <p className="mt-1 text-xs text-ink-500">Expires {formatDate(code.expires_at, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. Works once.</p>
          </div>
        ) : null}
        <Button variant="outline" onClick={() => gen.mutate()} loading={gen.isPending}><KeyRound /> {code ? 'Create a new code' : 'Create link code'}</Button>
      </CardContent>
    </Card>
  );
}

function AccountCard({ email }: { email: string }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  async function resetPw() {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` });
    if (error) toast.error(friendlyError(error)); else toast.success('We emailed you a link to change your password.');
  }
  async function del() {
    setBusy(true);
    const { error } = await supabase.rpc('delete_my_account');
    if (error) { toast.error(friendlyError(error)); setBusy(false); return; }
    await signOut();
    navigate('/', { replace: true });
    toast.success('Your account and data have been deleted.');
  }
  return (
    <Card>
      <CardHeader><CardTitle>Account</CardTitle><CardDescription>Signed in as {email}</CardDescription></CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={resetPw}><KeyRound /> Change password</Button>
        <Button variant="danger" onClick={() => setOpen(true)}><Trash2 /> Delete account</Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent title="Delete your account?" description="This permanently deletes your profile, quiz history, points and badges. This cannot be undone.">
            <Field label='Type DELETE to confirm' htmlFor="confirm-delete"><Input id="confirm-delete" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
            <div className="mt-5 flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" disabled={confirm !== 'DELETE'} loading={busy} onClick={del}>Delete forever</Button></div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
