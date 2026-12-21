// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { answerFor, cleanup, createUser, quizWithKey, serviceClient, type TestUser } from './helpers';

const users: TestUser[] = [];
let student: TestUser;
let intruder: TestUser;

beforeAll(async () => {
  student = await createUser({ display_name: 'Maryam' });
  intruder = await createUser();
  users.push(student, intruder);
});
afterAll(() => cleanup(users));

describe('quiz engine', () => {
  let attemptId: string;
  let key: Map<string, any>;
  let questions: any[];

  it('starts an attempt and serves questions without answer keys', async () => {
    const q = await quizWithKey('Rules of Noon Sakinah & Tanween');
    key = q.key;
    const { data: id, error } = await student.client.rpc('start_attempt', { p_quiz_id: q.quiz.id });
    expect(error).toBeNull();
    attemptId = id as string;
    const { data: attempt } = await student.client.rpc('get_attempt', { p_attempt_id: attemptId });
    const a = attempt as any;
    questions = a.questions;
    expect(questions.length).toBe(7);
    const raw = JSON.stringify(a);
    expect(raw).not.toContain('is_correct');
    expect(raw).not.toContain('"explanation"');
    expect(raw).not.toContain('yarmaloon'); // fill-in accepted answers never sent
  });

  it('resumes the same attempt after an interruption', async () => {
    const { quiz } = await quizWithKey('Rules of Noon Sakinah & Tanween');
    const { data: again } = await student.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    expect(again).toBe(attemptId);
  });

  it('rejects answers with options that are not part of the question', async () => {
    const q = questions.find((x) => x.type === 'single_choice');
    const { error } = await student.client.rpc('save_answer', {
      p_attempt_id: attemptId, p_question_id: q.question_id, p_answer: { option_id: '00000000-0000-0000-0000-000000000000' },
    });
    expect(error?.message).toMatch(/Invalid option/);
  });

  it('does not allow another user to read or answer the attempt', async () => {
    const r1 = await intruder.client.rpc('get_attempt', { p_attempt_id: attemptId });
    expect(r1.error?.message).toMatch(/not found/i);
    const r2 = await intruder.client.rpc('submit_attempt', { p_attempt_id: attemptId });
    expect(r2.error?.message).toMatch(/not found/i);
  });

  it('refuses instant feedback on a test-mode quiz', async () => {
    const q = questions[0];
    const { error } = await student.client.rpc('check_answer', { p_attempt_id: attemptId, p_question_id: q.question_id, p_answer: answerFor(key.get(q.question_id)) });
    expect(error?.message).toMatch(/practice/);
  });

  it('scores on the server: 5 correct, 1 wrong, 1 unanswered', async () => {
    for (const [i, q] of questions.entries()) {
      if (i === 6) continue; // leave unanswered
      const { error } = await student.client.rpc('save_answer', {
        p_attempt_id: attemptId, p_question_id: q.question_id, p_answer: answerFor(key.get(q.question_id), i !== 5) as never,
      });
      expect(error).toBeNull();
    }
    // Client-side tampering is irrelevant: only answers are sent, never scores.
    const { data, error } = await student.client.rpc('submit_attempt', { p_attempt_id: attemptId });
    expect(error).toBeNull();
    const r = data as any;
    expect(r.percentage).toBe(71.43);
    expect(r.passed).toBe(true); // passing score 60
    // 5 correct * 10 + completion 20 + pass 10 + first-quiz badge 10
    expect(r.points_earned).toBe(90);
    expect(r.rewards.new_badges.map((b: any) => b.slug)).toContain('first-quiz');
    expect(r.rewards.streak).toBe(1);
  });

  it('is idempotent: a second submit does not double-award', async () => {
    const { data } = await student.client.rpc('submit_attempt', { p_attempt_id: attemptId });
    expect((data as any).already_submitted).toBe(true);
    const { data: profile } = await student.client.from('profiles').select('total_points').single();
    expect(profile?.total_points).toBe(90);
    const { count } = await student.client.from('quiz_results').select('*', { count: 'exact', head: true });
    expect(count).toBe(1);
  });

  it('rejects saving answers after submission', async () => {
    const { error } = await student.client.rpc('save_answer', { p_attempt_id: attemptId, p_question_id: questions[0].question_id, p_answer: { option_id: questions[0].options[0]?.id ?? 'x' } });
    expect(error).not.toBeNull();
  });

  it('returns detailed corrections with explanations and references', async () => {
    const { data, error } = await student.client.rpc('get_attempt_review', { p_attempt_id: attemptId });
    expect(error).toBeNull();
    const rv = data as any;
    expect(rv.result.correct_count).toBe(5);
    expect(rv.result.incorrect_count).toBe(1);
    expect(rv.result.unanswered_count).toBe(1);
    const statuses = rv.questions.map((q: any) => q.status);
    expect(statuses.filter((s: string) => s === 'unanswered')).toHaveLength(1);
    for (const q of rv.questions) {
      expect(q.explanation.length).toBeGreaterThan(10);
      expect(q.reference).toBeTruthy();
      expect(q.correct).toBeTruthy();
    }
    const other = await intruder.client.rpc('get_attempt_review', { p_attempt_id: attemptId });
    expect(other.error).not.toBeNull();
  });

  it('a retry only awards points for improvement (no farming)', async () => {
    const { quiz } = await quizWithKey('Rules of Noon Sakinah & Tanween');
    const { data: id } = await student.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    expect(id).not.toBe(attemptId);
    const { data: a } = await student.client.rpc('get_attempt', { p_attempt_id: id as string });
    for (const q of (a as any).questions) {
      await student.client.rpc('save_answer', { p_attempt_id: id as string, p_question_id: q.question_id, p_answer: answerFor(key.get(q.question_id)) as never });
    }
    const { data } = await student.client.rpc('submit_attempt', { p_attempt_id: id as string });
    const r = data as any;
    expect(r.percentage).toBe(100);
    // 2 extra correct (7 vs best 5) * 10 + perfect bonus 20 + "Perfect Score" badge 15; no repeat completion/pass bonus
    expect(r.points_earned).toBe(55);
    const { data: att } = await student.client.from('quiz_attempts').select('attempt_number').eq('id', id as string).single();
    expect(att?.attempt_number).toBe(2);
  });

  it('keeps historical results accurate after the question is edited', async () => {
    const svc = serviceClient();
    const { data: before } = await student.client.rpc('get_attempt_review', { p_attempt_id: attemptId });
    const qid = (before as any).questions[0].question_id;
    const original = (before as any).questions[0].prompt;
    await svc.from('questions').update({ prompt: 'EDITED PROMPT AFTER THE FACT' }).eq('id', qid);
    const { data: after } = await student.client.rpc('get_attempt_review', { p_attempt_id: attemptId });
    expect((after as any).questions[0].prompt).toBe(original);
    await svc.from('questions').update({ prompt: original }).eq('id', qid);
  });
});

describe('practice mode', () => {
  it('gives instant feedback and locks the checked answer', async () => {
    const { quiz, key } = await quizWithKey('Letter Friends: Practice Round');
    const { data: id } = await student.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    const { data: a } = await student.client.rpc('get_attempt', { p_attempt_id: id as string });
    const q = (a as any).questions[0];
    const { data: fb, error } = await student.client.rpc('check_answer', { p_attempt_id: id as string, p_question_id: q.question_id, p_answer: answerFor(key.get(q.question_id), false) as never });
    expect(error).toBeNull();
    expect((fb as any).is_correct).toBe(false);
    expect((fb as any).explanation).toBeTruthy();
    const change = await student.client.rpc('save_answer', { p_attempt_id: id as string, p_question_id: q.question_id, p_answer: answerFor(key.get(q.question_id), true) as never });
    expect(change.error?.message).toMatch(/already been checked/);
  });
});

describe('timers', () => {
  it('auto-submits an expired attempt and counts time only up to the limit', async () => {
    const svc = serviceClient();
    const { quiz } = await quizWithKey('Qur\'an Basics');
    expect(quiz.time_limit_seconds).toBe(300);
    const { data: id } = await student.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    // Simulate the clock running out
    await svc.from('quiz_attempts').update({ started_at: new Date(Date.now() - 400_000).toISOString(), expires_at: new Date(Date.now() - 100_000).toISOString() }).eq('id', id as string);
    const { data: a } = await student.client.rpc('get_attempt', { p_attempt_id: id as string });
    expect((a as any).status).toBe('submitted');
    const { data: r } = await student.client.from('quiz_results').select('time_taken_seconds, unanswered_count').eq('attempt_id', id as string).single();
    expect(r?.time_taken_seconds).toBe(300);
    expect(r?.unanswered_count).toBe(7);
  });
});

describe('retry & attempt limits', () => {
  it('enforces max attempts configured by admins', async () => {
    const { quiz } = await quizWithKey('Hadith Terminology');
    expect(quiz.max_attempts).toBe(3);
    for (let i = 0; i < 3; i++) {
      const { data: id } = await intruder.client.rpc('start_attempt', { p_quiz_id: quiz.id });
      await intruder.client.rpc('submit_attempt', { p_attempt_id: id as string });
    }
    const { error } = await intruder.client.rpc('start_attempt', { p_quiz_id: quiz.id });
    expect(error?.message).toMatch(/all 3 attempts/);
  });
});
