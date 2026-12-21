import { describe, expect, it, beforeEach } from 'vitest';
import { clearLocal, isAnswered, loadLocal, mergeAnswers, normalizeAnswer, saveLocal, secondsRemaining } from './logic';

const left = [{ id: 'l1', text: 'A', is_arabic: false }, { id: 'l2', text: 'B', is_arabic: false }];

describe('isAnswered', () => {
  it('handles each question type', () => {
    expect(isAnswered({ type: 'single_choice', match_left: [] }, { option_id: 'x' })).toBe(true);
    expect(isAnswered({ type: 'true_false', match_left: [] }, {})).toBe(false);
    expect(isAnswered({ type: 'multiple_choice', match_left: [] }, { option_ids: [] })).toBe(false);
    expect(isAnswered({ type: 'multiple_choice', match_left: [] }, { option_ids: ['a'] })).toBe(true);
    expect(isAnswered({ type: 'fill_blank', match_left: [] }, { text: '   ' })).toBe(false);
    expect(isAnswered({ type: 'fill_blank', match_left: [] }, { text: 'Islam' })).toBe(true);
    expect(isAnswered({ type: 'matching', match_left: left }, { pairs: { l1: '1' } })).toBe(false);
    expect(isAnswered({ type: 'matching', match_left: left }, { pairs: { l1: '1', l2: '2' } })).toBe(true);
    expect(isAnswered({ type: 'single_choice', match_left: [] }, null)).toBe(false);
  });
});

describe('normalizeAnswer', () => {
  it('drops empty answers and duplicate selections', () => {
    expect(normalizeAnswer({ type: 'multiple_choice' }, { option_ids: ['a', 'a', 'b'] })).toEqual({ option_ids: ['a', 'b'] });
    expect(normalizeAnswer({ type: 'multiple_choice' }, { option_ids: [] })).toBeNull();
    expect(normalizeAnswer({ type: 'fill_blank' }, { text: '  ' })).toBeNull();
    expect(normalizeAnswer({ type: 'fill_blank' }, { text: 'x'.repeat(500) })?.text).toHaveLength(200);
    expect(normalizeAnswer({ type: 'matching' }, { pairs: { a: '1', b: '' } })).toEqual({ pairs: { a: '1' } });
    expect(normalizeAnswer({ type: 'single_choice' }, { option_id: 'z', text: 'junk' })).toEqual({ option_id: 'z' });
  });
});

describe('local persistence (refresh / interruption recovery)', () => {
  beforeEach(() => localStorage.clear());
  it('round-trips and clears', () => {
    saveLocal('a1', { answers: { q1: { option_id: 'o' } }, pending: ['q1'] });
    expect(loadLocal('a1').answers.q1).toEqual({ option_id: 'o' });
    clearLocal('a1');
    expect(loadLocal('a1')).toEqual({ answers: {}, pending: [] });
  });
  it('survives corrupt storage', () => {
    localStorage.setItem('nq-attempt-bad', '{not json');
    expect(loadLocal('bad')).toEqual({ answers: {}, pending: [] });
  });
  it('prefers unsynced local answers over server answers', () => {
    const merged = mergeAnswers({ q1: { answer: { option_id: 'server' } }, q2: { answer: { option_id: 'keep' } } },
      { answers: { q1: { option_id: 'local' } }, pending: ['q1'] });
    expect(merged).toEqual({ q1: { option_id: 'local' }, q2: { option_id: 'keep' } });
  });
});

describe('secondsRemaining', () => {
  it('corrects for clock skew and never goes negative', () => {
    const now = Date.parse('2026-01-01T10:00:00Z');
    expect(secondsRemaining('2026-01-01T10:01:00Z', 0, now)).toBe(60);
    expect(secondsRemaining('2026-01-01T10:01:00Z', 30_000, now)).toBe(30);
    expect(secondsRemaining('2026-01-01T09:00:00Z', 0, now)).toBe(0);
    expect(secondsRemaining(null, 0, now)).toBeNull();
  });
});
