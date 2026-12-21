// @vitest-environment node
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execSync } from 'node:child_process';
import type { Database } from '../../src/lib/database.types';

type Env = { url: string; anon: string; service: string };
let cached: Env | null = null;

/** Local stack credentials (from env, or `supabase status`). Never used in the browser bundle. */
export function env(): Env {
  if (cached) return cached;
  if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    cached = { url: process.env.SUPABASE_URL, anon: process.env.SUPABASE_ANON_KEY, service: process.env.SUPABASE_SERVICE_ROLE_KEY };
  } else {
    const s = JSON.parse(execSync('npx supabase status -o json', { env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
    cached = { url: s.API_URL, anon: s.ANON_KEY, service: s.SERVICE_ROLE_KEY };
  }
  return cached;
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } } as const;
export const serviceClient = () => createClient<Database>(env().url, env().service, opts);
export const anonClient = () => createClient<Database>(env().url, env().anon, opts);

export type TestUser = { id: string; email: string; password: string; client: SupabaseClient<Database> };

let counter = 0;
export async function createUser(meta: Record<string, unknown> = {}): Promise<TestUser> {
  const email = `t${Date.now()}${++counter}${Math.random().toString(36).slice(2, 6)}@example.test`;
  const password = 'Passw0rd!test';
  const admin = serviceClient();
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { display_name: 'Tester', account_type: 'student', age_group: 'ages-10-12', ...meta },
  });
  if (error) throw error;
  const client = anonClient();
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, email, password, client };
}

export async function createAdmin(): Promise<TestUser> {
  const u = await createUser({ display_name: 'Admin Tester', account_type: 'parent' });
  const { error } = await serviceClient().rpc('bootstrap_admin', { p_email: u.email });
  if (error) throw error;
  return u;
}

/** A published quiz with its answer key (read with service role, as tests need the key). */
export async function quizWithKey(title: string) {
  const svc = serviceClient();
  const { data: quiz, error } = await svc.from('quizzes').select('*').eq('title', title).single();
  if (error) throw error;
  const { data: qq } = await svc.from('quiz_questions').select('question_id, questions(type, answer_options(id, text, is_correct, match_text))').eq('quiz_id', quiz.id);
  const key = new Map<string, any>();
  for (const row of qq ?? []) key.set(row.question_id, row.questions);
  return { quiz, key };
}

/** Build a correct (or deliberately wrong) answer for a question from the key. */
export function answerFor(q: any, correct = true): Record<string, unknown> {
  const opts = q.answer_options as { id: string; text: string; is_correct: boolean; match_text: string | null }[];
  switch (q.type) {
    case 'multiple_choice':
      return { option_ids: correct ? opts.filter((o) => o.is_correct).map((o) => o.id) : [opts.find((o) => !o.is_correct)!.id] };
    case 'fill_blank':
      return { text: correct ? opts[0].text.toUpperCase() + '  ' : 'definitely wrong' };
    case 'matching': {
      const pairs: Record<string, string> = {};
      opts.forEach((o, i) => (pairs[o.id] = correct ? o.match_text! : opts[(i + 1) % opts.length].match_text!));
      return { pairs };
    }
    default:
      return { option_id: (correct ? opts.find((o) => o.is_correct) : opts.find((o) => !o.is_correct))!.id };
  }
}

export async function cleanup(users: TestUser[]) {
  const admin = serviceClient();
  for (const u of users) await admin.auth.admin.deleteUser(u.id).catch(() => undefined);
}
