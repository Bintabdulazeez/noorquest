import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MailCheck, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Spinner } from '@/components/ui/misc';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address'); return; }
    setLoading(true); setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/reset-password` });
    setLoading(false);
    if (error) setError(friendlyError(error)); else setSent(true);
  }
  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a secure link to choose a new password.">
      {sent ? (
        <div role="status" className="rounded-2xl bg-purple-50 p-6 text-purple-900">
          <MailCheck className="size-8 text-purple-600" />
          <p className="mt-3 font-semibold">Check your inbox</p>
          <p className="mt-1 text-sm text-ink-600">If an account exists for {email}, a reset link is on its way.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <Field label="Email" htmlFor="email" error={error}>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" loading={loading}>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-purple-700 hover:underline">Back to sign in</Link></p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const { session, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) { setError('At least 8 characters, with letters and numbers.'); return; }
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) setError(friendlyError(error)); else { setDone(true); setTimeout(() => navigate('/app/redirect', { replace: true }), 1500); }
  }
  if (authLoading) return <AuthLayout title="Reset your password"><Spinner /></AuthLayout>;
  if (!session) return (
    <AuthLayout title="Link expired" subtitle="This reset link is invalid or has expired.">
      <Button asChild size="lg"><Link to="/forgot-password">Request a new link</Link></Button>
    </AuthLayout>
  );
  return (
    <AuthLayout title="Choose a new password">
      {done ? <p role="status" className="flex items-center gap-2 font-semibold text-purple-800"><CheckCircle2 className="text-gold-500" /> Password updated! Taking you to your dashboard…</p> : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <Field label="New password" htmlFor="password"><Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label="Confirm new password" htmlFor="confirm" error={error}><Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" size="lg" loading={loading}>Update password</Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const [msg, setMsg] = useState<string | null>(null);
  async function resend() {
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setMsg(error ? friendlyError(error) : 'A new link has been sent.');
  }
  return (
    <AuthLayout title="Check your email" subtitle="One last step to keep your account safe.">
      <div className="rounded-2xl bg-purple-50 p-6">
        <MailCheck className="size-10 text-purple-600" />
        <p className="mt-3 text-purple-900">We sent a verification link to <strong>{email || 'your email'}</strong>. Open it to activate your account.</p>
        <p className="mt-2 text-sm text-ink-500">Can't find it? Check your spam folder.</p>
        {email && <Button variant="outline" className="mt-4" onClick={resend}>Resend link</Button>}
        {msg && <p role="status" className="mt-3 text-sm text-purple-800">{msg}</p>}
      </div>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-purple-700 hover:underline">Back to sign in</Link></p>
    </AuthLayout>
  );
}

/** Landing page for email confirmation links (PKCE code exchange happens automatically). */
export function AuthCallbackPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const err = params.get('error_description');
  useEffect(() => {
    if (!loading && session) navigate('/app/redirect', { replace: true });
  }, [loading, session, navigate]);
  if (!loading && !session) return (
    <AuthLayout title={err ? 'Link problem' : 'Email confirmed!'} subtitle={err ?? 'Your email is verified. Please sign in to continue.'}>
      <Button asChild size="lg"><Link to="/login">Sign in</Link></Button>
    </AuthLayout>
  );
  return <AuthLayout title="Signing you in…"><Spinner /></AuthLayout>;
}
