#!/usr/bin/env node
// Grants the admin role to an EXISTING, registered account. Run from a trusted machine only:
//
//   SUPABASE_URL=https://xyz.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs you@example.org
//
// The service-role key never goes into the frontend. bootstrap_admin() can only be executed with it,
// so no user can promote themselves through the public API.
import { createClient } from '@supabase/supabase-js';

const email = process.argv[2];
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: node scripts/create-admin.mjs <email-of-registered-account>');
  process.exit(1);
}
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment (never commit them).');
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await supabase.rpc('bootstrap_admin', { p_email: email });
if (error) {
  console.error('Failed:', error.message);
  process.exit(1);
}
console.log(data);
console.log('Sign out and back in to load the admin dashboard at /admin.');
