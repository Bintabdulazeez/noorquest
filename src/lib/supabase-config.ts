/** Validates the build-time Supabase settings so a mistyped value shows a clear message instead of a blank page. */
export type SupabaseConfig = { url: string; key: string; error: null } | { url: null; key: null; error: string };

function jwtRole(key: string): string | null {
  const parts = key.split('.');
  if (parts.length !== 3) return null;
  try {
    const json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

export function checkSupabaseConfig(rawUrl: string | undefined, rawKey: string | undefined): SupabaseConfig {
  const url = rawUrl?.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '') || '';
  const key = rawKey?.trim().replace(/^["']|["']$/g, '') || '';
  const fail = (error: string): SupabaseConfig => ({ url: null, key: null, error });

  if (!url && !key) return fail('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY were not set when this site was built.');
  if (!url) return fail('VITE_SUPABASE_URL was not set when this site was built.');
  if (!key) return fail('VITE_SUPABASE_ANON_KEY was not set when this site was built.');
  if (/^(eyJ|sb_)/.test(url)) return fail('VITE_SUPABASE_URL contains a key instead of the Project URL. It should look like https://abcdxyz.supabase.co');
  let parsed: URL;
  try { parsed = new URL(url); } catch { return fail(`VITE_SUPABASE_URL is not a valid web address ("${url.slice(0, 60)}"). It should look like https://abcdxyz.supabase.co`); }
  if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname)) return fail('VITE_SUPABASE_URL must start with https://');
  if (parsed.pathname !== '/' && parsed.pathname !== '') return fail(`VITE_SUPABASE_URL should be only the Project URL (https://${parsed.hostname}), without "${parsed.pathname}".`);
  // Never run with a secret key in the browser: refuse it outright.
  if (key.startsWith('sb_secret_') || jwtRole(key) === 'service_role') return fail('VITE_SUPABASE_ANON_KEY is set to a SECRET key. Remove it now, use the publishable/anon key instead, and rotate the secret key in Supabase.');
  if (!key.startsWith('sb_publishable_') && jwtRole(key) !== 'anon') return fail('VITE_SUPABASE_ANON_KEY does not look like a Supabase publishable (sb_publishable_…) or anon (eyJ…) key.');
  return { url: parsed.origin, key, error: null };
}
