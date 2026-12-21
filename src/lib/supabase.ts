import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = Boolean(url && anonKey);

/** Browser client. Uses only the public anon key — all access is enforced by RLS and RPC checks. */
export const supabase = createClient<Database>(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});

export function mediaUrl(path: string | null | undefined) {
  if (!path) return null;
  return supabase.storage.from('content-media').getPublicUrl(path).data.publicUrl;
}
