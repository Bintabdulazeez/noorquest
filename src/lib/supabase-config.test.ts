import { describe, expect, it } from 'vitest';
import { checkSupabaseConfig } from './supabase-config';

const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.sig`;

describe('checkSupabaseConfig', () => {
  it('accepts valid publishable and anon keys', () => {
    expect(checkSupabaseConfig('https://abc.supabase.co/', 'sb_publishable_xyz')).toEqual({ url: 'https://abc.supabase.co', key: 'sb_publishable_xyz', error: null });
    expect(checkSupabaseConfig(' "https://abc.supabase.co" ', jwt('anon')).error).toBeNull();
    expect(checkSupabaseConfig('http://127.0.0.1:54321', jwt('anon')).error).toBeNull();
  });
  it('explains common mistakes instead of crashing', () => {
    expect(checkSupabaseConfig(undefined, undefined).error).toMatch(/were not set/);
    expect(checkSupabaseConfig('abc.supabase.co', jwt('anon')).error).toMatch(/not a valid web address/);
    expect(checkSupabaseConfig('http://abc.supabase.co', jwt('anon')).error).toMatch(/https/);
    expect(checkSupabaseConfig('sb_publishable_xyz', 'sb_publishable_xyz').error).toMatch(/contains a key/);
    expect(checkSupabaseConfig('https://abc.supabase.co/rest/v1', jwt('anon')).error).toMatch(/only the Project URL/);
    expect(checkSupabaseConfig('https://abc.supabase.co', 'hello').error).toMatch(/does not look like/);
  });
  it('refuses secret keys', () => {
    expect(checkSupabaseConfig('https://abc.supabase.co', 'sb_secret_abc').error).toMatch(/SECRET/);
    expect(checkSupabaseConfig('https://abc.supabase.co', jwt('service_role')).error).toMatch(/SECRET/);
  });
});
