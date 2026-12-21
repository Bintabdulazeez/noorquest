/** Turn Supabase/PostgREST errors into friendly, child-appropriate messages. */
export function friendlyError(err: unknown): string {
  if (!err) return 'Something went wrong. Please try again.';
  const e = err as { message?: string; code?: string; status?: number };
  const msg = e.message ?? String(err);
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'We could not reach the server. Check your internet connection and try again.';
  if (/schema cache|relation .* does not exist|PGRST20[25]/i.test(msg) || e.code === 'PGRST205' || e.code === '42P01') return 'The database is not set up yet: the migrations have not been applied to this Supabase project.';
  if (/Invalid API key|No API key|invalid.*apikey/i.test(msg)) return 'This site is using an invalid Supabase key. Check VITE_SUPABASE_ANON_KEY in your hosting settings and redeploy.';
  if (/Invalid login credentials/i.test(msg)) return 'That email and password do not match. Please try again.';
  if (/Email not confirmed/i.test(msg)) return 'Please confirm your email first — check your inbox for the verification link.';
  if (/User already registered|already been registered/i.test(msg)) return 'An account with this email already exists. Try signing in instead.';
  if (/Password should|weak password/i.test(msg)) return 'Please choose a stronger password: at least 8 characters with letters and numbers.';
  if (/rate limit|too many/i.test(msg) && !/Too many incorrect/.test(msg)) return 'Too many tries in a short time. Please wait a moment and try again.';
  if (/JWT|not authenticated|sign in/i.test(msg)) return 'Your session has ended. Please sign in again.';
  if (/violates row-level security|permission denied/i.test(msg)) return 'You do not have permission to do that.';
  return msg.replace(/^Question is not valid: /, 'Please fix: ');
}
