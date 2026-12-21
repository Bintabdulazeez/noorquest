import type { Answer, AttemptQuestion } from '@/features/student/api';

/** Whether an answer counts as "answered" for the progress palette. */
export function isAnswered(q: Pick<AttemptQuestion, 'type' | 'match_left'>, a: Answer | undefined | null): boolean {
  if (!a) return false;
  switch (q.type) {
    case 'multiple_choice': return (a.option_ids?.length ?? 0) > 0;
    case 'fill_blank': return (a.text ?? '').trim().length > 0;
    case 'matching': return q.match_left.length > 0 && q.match_left.every((l) => !!a.pairs?.[l.id]);
    default: return !!a.option_id;
  }
}

/** Remove empty answers so we never save junk. Returns null when nothing is selected. */
export function normalizeAnswer(q: Pick<AttemptQuestion, 'type'>, a: Answer): Answer | null {
  switch (q.type) {
    case 'multiple_choice': return a.option_ids?.length ? { option_ids: [...new Set(a.option_ids)] } : null;
    case 'fill_blank': return (a.text ?? '').trim() ? { text: a.text!.slice(0, 200) } : null;
    case 'matching': {
      const pairs = Object.fromEntries(Object.entries(a.pairs ?? {}).filter(([, v]) => !!v));
      return Object.keys(pairs).length ? { pairs } : null;
    }
    default: return a.option_id ? { option_id: a.option_id } : null;
  }
}

type Stored = { answers: Record<string, Answer | null>; pending: string[]; flagged?: string[] };
const key = (attemptId: string) => `nq-attempt-${attemptId}`;

export function loadLocal(attemptId: string): Stored {
  try { return { answers: {}, pending: [], ...JSON.parse(localStorage.getItem(key(attemptId)) ?? '{}') }; } catch { return { answers: {}, pending: [] }; }
}
export function saveLocal(attemptId: string, s: Stored) {
  try { localStorage.setItem(key(attemptId), JSON.stringify(s)); } catch { /* storage full or disabled */ }
}
export function clearLocal(attemptId: string) { localStorage.removeItem(key(attemptId)); }

/** Server answers are the source of truth, except for local changes that have not been synced yet. */
export function mergeAnswers(server: Record<string, { answer: Answer }>, local: Stored): Record<string, Answer | null> {
  const out: Record<string, Answer | null> = Object.fromEntries(Object.entries(server).map(([k, v]) => [k, v.answer]));
  for (const qid of local.pending) out[qid] = local.answers[qid] ?? null;
  return out;
}

/** Seconds remaining, corrected for client/server clock skew. */
export function secondsRemaining(expiresAt: string | null | undefined, clockOffsetMs: number, now = Date.now()) {
  if (!expiresAt) return null;
  return Math.max(0, (new Date(expiresAt).getTime() - (now + clockOffsetMs)) / 1000);
}
