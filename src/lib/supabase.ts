import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { checkSupabaseConfig } from './supabase-config';

const config = checkSupabaseConfig(import.meta.env.VITE_SUPABASE_URL as string | undefined, import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

export const isConfigured = config.error === null;
/** Human-readable reason the site is not connected, or null when the settings are valid. */
export const configError = config.error;

/** Browser client. Uses only the public anon key — all access is enforced by RLS and RPC checks. */
export const supabase = createClient<Database>(config.url ?? 'http://localhost:54321', config.key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});

export function mediaUrl(path: string | null | undefined) {
  if (!path) return null;
  return supabase.storage.from('content-media').getPublicUrl(path).data.publicUrl;
}
