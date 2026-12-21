import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { GraduationCap, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { Checkbox } from '@/components/ui/misc';
import { AuthLayout } from './AuthLayout';

const base = z.object({
  display_name: z.string().trim().min(1, 'Please enter a first name or nickname').max(40, 'Keep it under 40 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
  terms: z.literal(true, { message: 'Please accept the terms and privacy policy' }),
});

export default function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [type, setType] = useState<'student' | 'parent'>(params.get('type') === 'parent' ? 'parent' : 'student');
  const [form, setForm] = useState({ display_name: '', email: '', password: '', age_group: '', guardian_consent: false, terms: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const ages = useQuery({
    queryKey: ['age-groups-public'],
    queryFn: async () => {
      const { data, error } = await supabase.from('age_groups').select('id, slug, name, level_label, min_age, max_age').eq('is_active', true).order('sort_order');
      if (error) throw error;
      if (!data.length) throw new Error('No age groups are set up yet. An administrator needs to add them in Admin → Settings → Age groups.');
      return data;
    },
  });
  const selectedAge = useMemo(() => ages.data?.find((a) => a.slug === form.age_group), [ages.data, form.age_group]);
  const needsConsent = type === 'student' && !!selectedAge && (selectedAge.max_age ?? 99) < 13;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const schema = type === 'student'
      ? base.extend({ age_group: z.string().min(1, 'Choose an age group'), guardian_consent: needsConsent ? z.literal(true, { message: 'A parent or guardian must agree for learners under 13' }) : z.boolean() })
      : base;
    const parsed = schema.safeParse(form);
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setErrors({}); setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(), password: form.password,
      options: {
        emailRedirectTo: `${location.origin}/auth/callback`,
        data: {
          account_type: type, display_name: form.display_name.trim(),
          age_group: type === 'student' ? form.age_group : undefined,
          guardian_consent: needsConsent ? form.guardian_consent : undefined,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      },
    });
    setLoading(false);
    if (error) { setError(friendlyError(error)); return; }
    if (data.session) navigate('/app/redirect', { replace: true });
    else navigate(`/verify-email?email=${encodeURIComponent(form.email.trim())}`, { replace: true });
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <AuthLayout title="Create your free account" subtitle="Join a joyful journey of Islamic learning.">
      <div role="radiogroup" aria-label="Account type" className="mb-6 grid grid-cols-2 gap-3">
        {([['student', 'I am a learner', GraduationCap], ['parent', 'I am a parent', Users]] as const).map(([v, label, Icon]) => (
          <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)}
            className={cn('flex items-center gap-3 rounded-2xl border-2 p-4 text-left text-sm font-semibold transition-colors', type === v ? 'border-royal bg-purple-50 text-purple-900' : 'border-purple-100 bg-white text-ink-600 hover:border-purple-200')}>
            <Icon className="size-5 shrink-0" /> {label}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Field label={type === 'student' ? 'First name or nickname' : 'Your name'} htmlFor="display_name" error={errors.display_name}
          hint={type === 'student' ? 'Only you and your parents see this. Leaderboards use a fun nickname instead.' : undefined}>
          <Input id="display_name" autoComplete="given-name" value={form.display_name} onChange={set('display_name')} aria-invalid={!!errors.display_name} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email} hint={type === 'student' ? "Younger learners can use a parent's email." : undefined}>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters, with letters and numbers.">
          <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />
        </Field>
        {type === 'student' && (
          <Field label="Age group" htmlFor="age_group" error={errors.age_group} hint="This helps us suggest quizzes. You can learn at any level you like.">
            <Select id="age_group" value={form.age_group} onChange={set('age_group')} aria-invalid={!!errors.age_group} disabled={!ages.data}>
              <option value="">{ages.isPending ? 'Loading age groups…' : ages.isError ? 'Age groups unavailable' : 'Choose an age group…'}</option>
              {ages.data?.map((a) => <option key={a.slug} value={a.slug}>{a.name} · {a.level_label}</option>)}
            </Select>
          </Field>
        )}
        {type === 'student' && ages.isError && (
          <div role="alert" className="-mt-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            We couldn't load the age groups: {friendlyError(ages.error)}{' '}
            <button type="button" className="font-semibold underline" onClick={() => ages.refetch()}>Try again</button>
          </div>
        )}
        {needsConsent && (
          <label className="flex items-start gap-3 rounded-2xl bg-cream p-4 text-sm text-purple-900">
            <Checkbox checked={form.guardian_consent} onCheckedChange={(v) => setForm({ ...form, guardian_consent: v === true })} aria-label="Parent or guardian consent" className="mt-0.5" />
            <span>I am a parent or guardian creating this account, or I have my parent's or guardian's permission. <span className="text-ink-500">A parent can link their own account later to see progress and manage settings.</span>
              {errors.guardian_consent && <span role="alert" className="mt-1 block font-medium text-rose-600">{errors.guardian_consent}</span>}</span>
          </label>
        )}
        <label className="flex items-start gap-3 text-sm text-ink-600">
          <Checkbox checked={form.terms} onCheckedChange={(v) => setForm({ ...form, terms: v === true })} aria-label="Accept terms" className="mt-0.5" />
          <span>I agree to the <Link to="/terms" className="font-semibold text-purple-700 underline">Terms</Link> and <Link to="/privacy" className="font-semibold text-purple-700 underline">Privacy Policy</Link>.
            {errors.terms && <span role="alert" className="mt-1 block font-medium text-rose-600">{errors.terms}</span>}</span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
        <Button type="submit" size="lg" loading={loading}>Create account</Button>
        <p className="text-center text-sm text-ink-500">Already have an account? <Link to="/login" className="font-semibold text-purple-700 hover:underline">Sign in</Link></p>
      </form>
    </AuthLayout>
  );
}
