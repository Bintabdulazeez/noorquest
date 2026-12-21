import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { AuthLayout } from './AuthLayout';

const schema = z.object({ email: z.string().trim().email('Enter a valid email address'), password: z.string().min(1, 'Enter your password') });

export default function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setUnconfirmed(false);
    const parsed = schema.safeParse(form);
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]))); return; }
    setErrors({}); setLoading(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setLoading(false);
    if (error) {
      if (/not confirmed/i.test(error.message)) setUnconfirmed(true);
      setError(friendlyError(error));
      return;
    }
    navigate(params.get('next') || '/app/redirect', { replace: true });
  }

  async function resend() {
    const { error } = await supabase.auth.resend({ type: 'signup', email: form.email, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setError(error ? friendlyError(error) : 'We sent a new verification link. Please check your inbox.');
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue your learning journey.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={form.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <Input id="password" type="password" autoComplete="current-password" value={form.password} aria-invalid={!!errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <div className="-mt-2 text-right"><Link to="/forgot-password" className="text-sm font-semibold text-purple-700 hover:underline">Forgot password?</Link></div>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}{unconfirmed && <> <button type="button" onClick={resend} className="underline">Resend link</button></>}</p>}
        <Button type="submit" size="lg" loading={loading}>Sign in</Button>
        <p className="text-center text-sm text-ink-500">New here? <Link to="/register" className="font-semibold text-purple-700 hover:underline">Create a free account</Link></p>
      </form>
    </AuthLayout>
  );
}
