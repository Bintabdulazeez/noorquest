// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anonClient, cleanup, createAdmin, createUser, serviceClient, type TestUser } from './helpers';

const users: TestUser[] = [];
let student: TestUser;
let other: TestUser;

beforeAll(async () => {
  student = await createUser({ display_name: 'Aisha' });
  other = await createUser({ display_name: 'Yusuf' });
  users.push(student, other);
});
afterAll(() => cleanup(users));

describe('registration & profiles', () => {
  it('creates a profile with a privacy-safe nickname and student role', async () => {
    const { data } = await student.client.from('profiles').select('*').eq('id', student.id).single();
    expect(data?.display_name).toBe('Aisha');
    expect(data?.account_type).toBe('student');
    expect(data?.nickname).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ \d+$/);
    expect(data?.nickname).not.toContain('Aisha');
    const { data: roles } = await student.client.from('user_roles').select('role');
    expect(roles?.map((r) => r.role)).toEqual(['student']);
  });

  it('ignores attempts to self-register as admin', async () => {
    const sneaky = await createUser({ account_type: 'admin', role: 'admin' });
    users.push(sneaky);
    const { data: roles } = await sneaky.client.from('user_roles').select('role');
    expect(roles?.map((r) => r.role)).toEqual(['student']);
  });

  it('prevents users from granting themselves roles', async () => {
    const { error } = await student.client.from('user_roles').insert({ user_id: student.id, role: 'admin' });
    expect(error).not.toBeNull();
    const { data } = await student.client.from('user_roles').select('role');
    expect(data?.map((r) => r.role)).not.toContain('admin');
  });

  it('prevents users from editing points or status, but allows harmless fields', async () => {
    const bad = await student.client.from('profiles').update({ total_points: 99999 } as never).eq('id', student.id);
    expect(bad.error).not.toBeNull();
    const bad2 = await student.client.from('profiles').update({ status: 'active' } as never).eq('id', student.id);
    expect(bad2.error).not.toBeNull();
    const ok = await student.client.from('profiles').update({ display_name: 'Aisha B', avatar: 'moon' }).eq('id', student.id);
    expect(ok.error).toBeNull();
  });

  it('users cannot read other users’ profiles', async () => {
    const { data } = await student.client.from('profiles').select('id').eq('id', other.id);
    expect(data).toEqual([]);
  });

  it('under-13 learners cannot opt in to leaderboards without a verified parent', async () => {
    const young = await createUser({ age_group: 'ages-7-9', guardian_consent: true });
    users.push(young);
    const { data: p } = await young.client.from('profiles').select('leaderboard_visible, parental_consent').single();
    expect(p).toEqual({ leaderboard_visible: false, parental_consent: 'guardian_confirmed' });
    const { error } = await young.client.from('profiles').update({ leaderboard_visible: true }).eq('id', young.id);
    expect(error?.message).toMatch(/parent/i);
  });
});

describe('content protection', () => {
  it('students cannot read questions, answer keys or attempt snapshots directly', async () => {
    for (const table of ['questions', 'answer_options', 'quiz_questions', 'attempt_questions'] as const) {
      const { data } = await student.client.from(table).select('*').limit(5);
      expect(data ?? []).toEqual([]);
    }
  });

  it('anonymous visitors can browse categories but not answers', async () => {
    const anon = anonClient();
    const { data: cats } = await anon.rpc('get_categories_overview');
    expect((cats as any[]).length).toBe(6);
    const { data: opts } = await anon.from('answer_options').select('*').limit(1);
    expect(opts ?? []).toEqual([]);
    const { error } = await anon.rpc('get_student_dashboard');
    expect(error).not.toBeNull();
  });

  it('students cannot write content', async () => {
    const { data: cat } = await serviceClient().from('categories').select('id').limit(1).single();
    const ins = await student.client.from('categories').insert({ slug: 'hack', name: 'Hack' });
    expect(ins.error).not.toBeNull();
    const upd = await student.client.from('quizzes').update({ title: 'Hacked' }).eq('category_id', cat!.id).select();
    expect(upd.data ?? []).toEqual([]);
  });

  it('students cannot call admin RPCs or the bootstrap function', async () => {
    const calls = [
      student.client.rpc('admin_overview'),
      student.client.rpc('admin_list_users', {}),
      student.client.rpc('admin_set_role', { p_user: student.id, p_role: 'admin', p_grant: true }),
      student.client.rpc('admin_reports'),
      student.client.rpc('bootstrap_admin' as never, { p_email: student.email } as never),
    ];
    for (const res of await Promise.all(calls)) expect(res.error).not.toBeNull();
    const { data } = await student.client.from('user_roles').select('role');
    expect(data?.map((r) => r.role)).toEqual(['student']);
  });

  it('students cannot write points, results or badges directly', async () => {
    const r1 = await student.client.from('points_transactions').insert({ user_id: student.id, amount: 1000, reason: 'admin_adjustment', ref_id: 'x' });
    expect(r1.error).not.toBeNull();
    const { data: badge } = await student.client.from('badges').select('id').limit(1).single();
    const r2 = await student.client.from('student_badges').insert({ user_id: student.id, badge_id: badge!.id });
    expect(r2.error).not.toBeNull();
  });
});

describe('administrators', () => {
  it('bootstrap admin can access admin APIs and is audit logged', async () => {
    const admin = await createAdmin();
    users.push(admin);
    const { data, error } = await admin.client.rpc('admin_overview');
    expect(error).toBeNull();
    expect((data as any).quizzes_published).toBeGreaterThanOrEqual(20);
    const { data: logs } = await admin.client.from('audit_logs').select('action').eq('action', 'bootstrap_admin').limit(1);
    expect(logs?.length).toBe(1);
  });

  it('admin cannot remove their own admin role, but can grant reviewer', async () => {
    const admin = await createAdmin();
    users.push(admin);
    const self = await admin.client.rpc('admin_set_role', { p_user: admin.id, p_role: 'admin', p_grant: false });
    expect(self.error?.message).toMatch(/own admin/);
    const grant = await admin.client.rpc('admin_set_role', { p_user: other.id, p_role: 'reviewer', p_grant: true });
    expect(grant.error).toBeNull();
    // Reviewer can read questions but not edit categories
    const { data: q } = await other.client.from('questions').select('id').limit(1);
    expect(q?.length).toBe(1);
    const upd = await other.client.from('categories').update({ name: 'X' }).neq('slug', '').select();
    expect(upd.data ?? []).toEqual([]);
    await admin.client.rpc('admin_set_role', { p_user: other.id, p_role: 'reviewer', p_grant: false });
  });

  it('suspending a user blocks sign-in and quiz access', async () => {
    const admin = await createAdmin();
    const victim = await createUser();
    users.push(admin, victim);
    const { error } = await admin.client.rpc('admin_set_user_status', { p_user: victim.id, p_status: 'suspended' });
    expect(error).toBeNull();
    const { data: quiz } = await serviceClient().from('quizzes').select('id').eq('status', 'published').limit(1).single();
    const start = await victim.client.rpc('start_attempt', { p_quiz_id: quiz!.id });
    expect(start.error?.message).toMatch(/suspended/);
    const login = await anonClient().auth.signInWithPassword({ email: victim.email, password: victim.password });
    expect(login.error).not.toBeNull();
    await admin.client.rpc('admin_set_user_status', { p_user: victim.id, p_status: 'active' });
    const relogin = await anonClient().auth.signInWithPassword({ email: victim.email, password: victim.password });
    expect(relogin.error).toBeNull();
  });

  it('lists users with search and pagination', async () => {
    const admin = await createAdmin();
    users.push(admin);
    const { data, error } = await admin.client.rpc('admin_list_users', { p_search: student.email, p_limit: 10, p_offset: 0 });
    expect(error).toBeNull();
    expect((data as any).total).toBe(1);
    expect((data as any).rows[0].email).toBe(student.email);
  });
});
