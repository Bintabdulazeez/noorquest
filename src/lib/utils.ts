import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r.toString().padStart(2, '0')}s` : `${r}s`;
}

export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export function formatDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(undefined, opts).format(new Date(iso));
}

export function relativeTime(iso: string | null | undefined) {
  if (!iso) return 'never';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (diff < 60) return 'just now';
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), 'minute');
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), 'hour');
  return rtf.format(-Math.round(diff / 86400), 'day');
}

export const DIFFICULTIES = ['beginner', 'easy', 'intermediate', 'advanced', 'expert'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const difficultyLabel = (d: string) => d.charAt(0).toUpperCase() + d.slice(1);

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: 'Single answer',
  multiple_choice: 'Multiple select',
  true_false: 'True or false',
  fill_blank: 'Fill in the blank',
  matching: 'Matching',
  arabic_completion: 'Arabic completion',
};

export const hasArabic = (s: string | null | undefined) => !!s && /[\u0600-\u06FF]/.test(s);

/** Supportive feedback for a score — never shaming. */
export function encouragement(pct: number) {
  if (pct === 100) return { title: 'MashaAllah — a perfect score!', body: 'Every answer correct. May Allah bless your learning.' };
  if (pct >= 80) return { title: 'Excellent work, MashaAllah!', body: 'You really know this topic. Review the few you missed to make it perfect.' };
  if (pct >= 60) return { title: 'Well done!', body: 'You passed. Look through the corrections — each one is a chance to learn something new.' };
  if (pct >= 30) return { title: 'Good effort — keep going!', body: 'Learning takes patience (sabr). Read the explanations below and try again when you are ready.' };
  return { title: 'Every scholar started as a beginner', body: 'Read through the explanations below — you will learn so much from them. Try again whenever you like.' };
}
