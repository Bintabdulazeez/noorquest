// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { answerFor, cleanup, createAdmin, createUser, quizWithKey, serviceClient, type TestUser } from './helpers';

const users: TestUser[] = [];
let child: TestUser;
let parent: TestUser;
let strangerParent: TestUser;

async function completeQuiz(u: TestUser, title: string, correct = true, challenge?: string) {
  const { quiz, key } = await quizWithKey(title);
  const { data: id, error } = await u.client.rpc('start_attempt', { p_quiz_id: quiz.id, p_daily_challenge_id: challenge });
  if (error) throw error;
  const { data: a } = await u.client.rpc('get_attempt', { p_attempt_id: id as string });
  for (const q of (a as any).questions) {
    await u.client.rpc('save_answer', { p_attempt_id: id as string, p_question_id: q.question_id, p_answer: answerFor(key.get(q.question_id), correct) as never });
  }
  const { data } = await u.client.rpc('submit_attempt', { p_attempt_id: id as string });
  return { attemptId: id as string, result: data as any };
}

beforeAll(async () => {
  child = await createUser({ display_name: 'Zayd', age_group: 'ages-7-9', guardian_consent: true });
  parent = await createUser({ display_name: 'Umm Zayd', account_type: 'parent' });
  strangerParent = await createUser({ display_name: 'Stranger', account_type: 'parent' });
  users.push(child, parent, strangerParent);
});
afterAll(() => cleanup(users));

describe('parent–child linking', () => {
  let attemptId: string;

  it('parents cannot generate codes; children can', async () => {
    const p = await parent.client.rpc('generate_link_code');
    expect(p.error).not.toBeNull();
    const c = await child.client.rpc('generate_link_code');
    expect(c.error).toBeNull();
    expect((c.data as any).code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });

  it('rejects wrong codes and links with the right one', async () => {
    const bad = await parent.client.rpc('link_child', { p_code: 'ZZZZZZZZ' });
    expect((bad.data as any).ok).toBe(false);
    const { data: fam } = await child.client.rpc('get_my_family');
    const code = (fam as any).active_code.code as string;
    const good = await parent.client.rpc('link_child', { p_code: code.toLowerCase().replace(/(.{4})/, '$1-') });
    expect((good.data as any).ok).toBe(true);
    const reuse = await strangerParent.client.rpc('link_child', { p_code: code });
    expect((reuse.data as any).ok).toBe(false);
    const { data: fam2 } = await child.client.rpc('get_my_family');
    expect((fam2 as any).parents[0].display_name).toBe('Umm Zayd');
  });

  it('linked parent sees the child’s progress; other parents do not', async () => {
    ({ attemptId } = await completeQuiz(child, 'Early Life of the Prophet ﷺ'));
    const { data: overview } = await parent.client.rpc('get_parent_overview');
    const kid = (overview as any).children[0];
    expect(kid.display_name).toBe('Zayd');
    expect(kid.quizzes_completed).toBe(1);
    const { data: report, error } = await parent.client.rpc('get_child_report', { p_child: child.id });
    expect(error).toBeNull();
    expect((report as any).history).toHaveLength(1);
    const review = await parent.client.rpc('get_attempt_review', { p_attempt_id: attemptId });
    expect(review.error).toBeNull();

    const s1 = await strangerParent.client.rpc('get_child_report', { p_child: child.id });
    expect(s1.error).not.toBeNull();
    const s2 = await strangerParent.client.from('quiz_results').select('*').eq('user_id', child.id);
    expect(s2.data).toEqual([]);
    const s3 = await strangerParent.client.rpc('get_attempt_review', { p_attempt_id: attemptId });
    expect(s3.error).not.toBeNull();
    const s4 = await strangerParent.client.from('profiles').select('*').eq('id', child.id);
    expect(s4.data).toEqual([]);
  });

  it('parent can pause learning and enable leaderboards for an under-13 child', async () => {
    const { error } = await parent.client.rpc('parent_update_child', { p_child: child.id, p_settings: { status: 'paused', leaderboard_visible: true } });
    expect(error).toBeNull();
    const { quiz } = await quizWithKey('Qur\'an Basics');
    const start = await child.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    expect(start.error?.message).toMatch(/paused/);
    await parent.client.rpc('parent_update_child', { p_child: child.id, p_settings: { status: 'active' } });
    const again = await child.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    expect(again.error).toBeNull();
    // Parents cannot suspend (admin-only status)
    const bad = await parent.client.rpc('parent_update_child', { p_child: child.id, p_settings: { status: 'suspended' } });
    expect(bad.error).not.toBeNull();
  });

  it('stranger cannot modify someone else’s child', async () => {
    const { error } = await strangerParent.client.rpc('parent_update_child', { p_child: child.id, p_settings: { status: 'paused' } });
    expect(error).not.toBeNull();
  });

  it('rate-limits repeated wrong codes', async () => {
    for (let i = 0; i < 10; i++) await strangerParent.client.rpc('link_child', { p_code: 'AAAAAAAA' });
    const { error } = await strangerParent.client.rpc('link_child', { p_code: 'AAAAAAAA' });
    expect(error?.message).toMatch(/Too many/);
  });
});

describe('gamification', () => {
  it('daily challenge is created once per day and awards its bonus once', async () => {
    const learner = await createUser({ age_group: 'ages-10-12' });
    users.push(learner);
    const { data: c1 } = await learner.client.rpc('get_daily_challenge');
    const { data: c2 } = await learner.client.rpc('get_daily_challenge');
    expect((c1 as any).id).toBe((c2 as any).id);
    expect((c1 as any).completed).toBe(false);
    const quizTitle = (c1 as any).quiz.title;
    const { result } = await completeQuiz(learner, quizTitle, true, (c1 as any).id);
    expect(result.rewards.challenge_bonus).toBe(30);
    const { data: c3 } = await learner.client.rpc('get_daily_challenge');
    expect((c3 as any).completed).toBe(true);
    const { result: again } = await completeQuiz(learner, quizTitle, true, (c1 as any).id);
    expect(again.rewards.challenge_bonus).toBe(0);
    const { data: notes } = await learner.client.from('notifications').select('type');
    expect(notes?.map((n) => n.type)).toEqual(expect.arrayContaining(['daily_challenge', 'achievement']));
  });

  it('dashboard reflects real stats', async () => {
    const learner = await createUser();
    users.push(learner);
    const empty = (await learner.client.rpc('get_student_dashboard')).data as any;
    expect(empty.total_points).toBe(0);
    expect(empty.quizzes_completed).toBe(0);
    await completeQuiz(learner, 'The Pillars of Iman');
    const d = (await learner.client.rpc('get_student_dashboard')).data as any;
    expect(d.quizzes_completed).toBe(1);
    expect(Number(d.average_score)).toBe(100);
    expect(d.streak).toBe(1);
    expect(d.total_points).toBeGreaterThan(0);
    expect(d.badges.map((b: any) => b.slug)).toEqual(expect.arrayContaining(['first-quiz', 'perfect-score']));
    expect(d.recent[0].title).toBe('The Pillars of Iman');
    expect(d.weekly_goal.completed).toBe(1);
  });

  it('category badges are awarded when the criteria are met', async () => {
    const learner = await createUser();
    users.push(learner);
    await completeQuiz(learner, 'First Steps with Hadith');
    const { result } = await completeQuiz(learner, 'An-Nawawi\'s Forty Hadith');
    expect(result.rewards.new_badges.map((b: any) => b.slug)).toContain('hadith-learner');
  });

  it('leaderboard shows only opted-in users by nickname', async () => {
    const teen = await createUser({ age_group: 'ages-13-15', display_name: 'SecretRealName' });
    users.push(teen);
    await completeQuiz(teen, 'Hadith Terminology');
    const { data } = await teen.client.rpc('get_leaderboard', { p_period: 'weekly', p_limit: 100 });
    const lb = data as any;
    const raw = JSON.stringify(lb);
    expect(raw).not.toContain('SecretRealName');
    expect(raw).not.toContain('@');
    expect(lb.entries.some((e: any) => e.is_me)).toBe(true);
    expect(lb.me.rank).toBeGreaterThanOrEqual(1);
    // Under-13 child without leaderboard opt-in never appears
    const { data: kid } = await serviceClient().from('profiles').select('nickname').eq('id', users[0].id).single();
    await serviceClient().from('profiles').update({ leaderboard_visible: false }).eq('id', users[0].id);
    const { data: lb2 } = await teen.client.rpc('get_leaderboard', { p_period: 'weekly', p_limit: 100 });
    expect(JSON.stringify(lb2)).not.toContain(kid!.nickname);
  });

  it('admin question workflow: validation, review, publish guard, import', async () => {
    const admin = await createAdmin();
    users.push(admin);
    const { data: cat } = await admin.client.from('categories').select('id').eq('slug', 'fiqh').single();
    // Invalid question cannot be submitted for review
    const invalid = await admin.client.rpc('admin_save_question', { p_payload: {
      category_id: cat!.id, type: 'single_choice', prompt: 'Broken question?', explanation: 'x', status: 'under_review',
      options: [{ text: 'A', is_correct: true }, { text: 'B', is_correct: true }] } });
    expect(invalid.error?.message).toMatch(/exactly 1 correct/);
    // A question without a genuine source reference cannot leave draft
    const noRef = await admin.client.rpc('admin_save_question', { p_payload: {
      category_id: cat!.id, type: 'true_false', prompt: 'Unreferenced claim?', explanation: 'Some explanation', status: 'under_review',
      options: [{ text: 'True', is_correct: true }, { text: 'False', is_correct: false }] } });
    expect(noRef.error?.message).toMatch(/source reference/);
    const noRefApprove = await admin.client.rpc('admin_save_question', { p_payload: {
      category_id: cat!.id, type: 'true_false', prompt: 'Unreferenced claim?', explanation: 'Some explanation', status: 'approved',
      options: [{ text: 'True', is_correct: true }, { text: 'False', is_correct: false }] } });
    expect(noRefApprove.error?.message).toMatch(/source reference/);

    const { data: qid, error } = await admin.client.rpc('admin_save_question', { p_payload: {
      category_id: cat!.id, type: 'true_false', prompt: 'Wudu is required before Salah.', explanation: 'Qur\'an 5:6', reference: 'Qur\'an 5:6',
      difficulty: 'easy', status: 'under_review', options: [{ text: 'True', is_correct: true }, { text: 'False', is_correct: false }] } });
    expect(error).toBeNull();

    // A quiz with no approved questions cannot be published
    const { data: quizId } = await admin.client.rpc('admin_save_quiz', { p_payload: { category_id: cat!.id, title: 'Test Quiz From Admin', difficulty: 'easy', age_group_ids: [2, 3] } });
    await admin.client.rpc('admin_set_quiz_questions', { p_quiz: quizId as string, p_question_ids: [qid as string] });
    const pub1 = await admin.client.from('quizzes').update({ status: 'published' }).eq('id', quizId as string);
    expect(pub1.error?.message).toMatch(/approved question/);
    await admin.client.rpc('admin_set_question_status', { p_question: qid as string, p_status: 'approved' });
    const pub2 = await admin.client.from('quizzes').update({ status: 'published' }).eq('id', quizId as string);
    expect(pub2.error).toBeNull();
    const { data: q } = await admin.client.from('questions').select('status, reviewed_by').eq('id', qid as string).single();
    expect(q).toEqual({ status: 'published', reviewed_by: admin.id });

    // Bulk import is all-or-nothing
    const badImport = await admin.client.rpc('admin_import_questions', { p_rows: [
      { category_id: cat!.id, type: 'fill_blank', prompt: 'Zakah is one of the pillars of ____', options: [{ text: 'Islam' }], status: 'approved', explanation: 'Zakah is the third pillar of Islam.', reference: 'Sahih al-Bukhari 8' },
      { category_id: cat!.id, type: 'matching', prompt: 'Bad matching', options: [{ text: 'A' }], status: 'approved', explanation: 'Bad pair test.', reference: 'Test reference' },
    ], p_quiz_id: quizId as string });
    expect(badImport.error?.message).toMatch(/row\\?":\s*2/);
    const good = await admin.client.rpc('admin_import_questions', { p_rows: [
      { category_id: cat!.id, type: 'fill_blank', prompt: 'Zakah is one of the pillars of ____', options: [{ text: 'Islam' }], status: 'approved', explanation: 'Zakah is the third pillar of Islam.', reference: 'Sahih al-Bukhari 8' },
    ], p_quiz_id: quizId as string });
    expect((good.data as any).imported).toBe(1);

    // Audit trail exists
    const { data: logs } = await admin.client.from('audit_logs').select('action, entity').eq('actor_id', admin.id);
    expect(logs!.map((l) => l.action)).toEqual(expect.arrayContaining(['question_status', 'import_questions', 'set_quiz_questions']));

    // Cleanup the test quiz
    await serviceClient().from('quizzes').delete().eq('id', quizId as string);
  });
});

describe('account deletion', () => {
  it('a learner can delete their own account and all their data', async () => {
    const u = await createUser();
    await completeQuiz(u, 'Taharah & Wudu');
    const { error } = await u.client.rpc('delete_my_account');
    expect(error).toBeNull();
    const svc = serviceClient();
    const { data: p } = await svc.from('profiles').select('id').eq('id', u.id);
    expect(p).toEqual([]);
    const { data: r } = await svc.from('quiz_results').select('attempt_id').eq('user_id', u.id);
    expect(r).toEqual([]);
  });
});
