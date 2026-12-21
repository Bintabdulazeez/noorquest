import { z } from 'zod';

export const CSV_COLUMNS = ['type', 'prompt', 'prompt_arabic', 'options', 'correct', 'explanation', 'reference', 'difficulty', 'category_slug', 'status'] as const;
export const CSV_TEMPLATE = [
  CSV_COLUMNS.join(','),
  'single_choice,How many surahs are in the Qur\'an?,,114|100|99|30,1,The Qur\'an has 114 surahs.,The Mushaf,beginner,quran,under_review',
  'multiple_choice,Which are pillars of Iman?,,Belief in Allah|Belief in angels|Fasting,1|2,From Hadith Jibril.,Sahih Muslim 8,easy,tawheed,draft',
  'true_false,Hajj is performed in Dhul-Hijjah.,,True|False,1,The rites take place in Dhul-Hijjah.,Qur\'an 2:197,easy,fiqh,draft',
  'fill_blank,Actions are only by ____.,,intentions|intention|niyyah,,Narrated by Umar.,Sahih al-Bukhari 1,easy,hadith,draft',
  'matching,Match the prayer to its rak\'ahs.,,Fajr=2|Maghrib=3|Dhuhr=4,,Fajr 2 Maghrib 3 Dhuhr 4.,Sahih al-Bukhari 350,easy,fiqh,draft',
  'arabic_completion,Complete the ayah:,الْحَمْدُ لِلَّهِ رَبِّ ...,الْعَالَمِينَ|النَّاسِ|الْفَلَقِ,1,All praise is for Allah Lord of the worlds.,Qur\'an 1:2,easy,quran,draft',
].join('\n');

const TYPES = ['single_choice', 'multiple_choice', 'true_false', 'fill_blank', 'matching', 'arabic_completion'] as const;
const rowSchema = z.object({
  type: z.enum(TYPES, { message: `type must be one of ${TYPES.join(', ')}` }),
  prompt: z.string({ message: 'prompt is required' }).trim().min(3, 'prompt is required (3+ characters)').max(1000),
  prompt_arabic: z.string().trim().max(1000).optional().default(''),
  options: z.string({ message: 'options are required' }).trim().min(1, 'options are required'),
  correct: z.string().trim().optional().default(''),
  explanation: z.string({ message: 'explanation is required' }).trim().min(1, 'explanation is required').max(2000),
  reference: z.string().trim().max(500).optional().default(''),
  difficulty: z.enum(['beginner', 'easy', 'intermediate', 'advanced', 'expert']).optional().default('beginner'),
  category_slug: z.string({ message: 'category_slug is required' }).trim().min(1, 'category_slug is required'),
  status: z.enum(['draft', 'under_review'], { message: 'status must be draft or under_review (approval happens in review)' }).optional().default('draft'),
});

export type QuestionPayload = {
  category_id: string; type: string; prompt: string; prompt_arabic: string; explanation: string; reference: string;
  difficulty: string; status: string; options: { text: string; is_correct: boolean; is_arabic: boolean; match_text?: string }[];
};

const arabic = (s: string) => /[\u0600-\u06FF]/.test(s) && !/[A-Za-z]/.test(s);

/** Validate and convert one CSV row into an admin_save_question payload. */
export function parseRow(raw: Record<string, string | undefined>, categories: Map<string, string>): { ok: true; payload: QuestionPayload } | { ok: false; errors: string[] } {
  const clean = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.trim().toLowerCase(), v === '' ? undefined : v]));
  const parsed = rowSchema.safeParse(clean);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => i.message) };
  const r = parsed.data;
  const errors: string[] = [];
  const category_id = categories.get(r.category_slug);
  if (!category_id) errors.push(`unknown category_slug "${r.category_slug}"`);
  const parts = r.options.split('|').map((s) => s.trim()).filter(Boolean);
  let options: QuestionPayload['options'] = [];

  if (r.type === 'matching') {
    options = parts.map((p) => { const [l, ...rest] = p.split('='); return { text: (l ?? '').trim(), match_text: rest.join('=').trim(), is_correct: false, is_arabic: arabic(l ?? '') }; });
    if (options.length < 2) errors.push('matching needs at least 2 pairs (left=right|left=right)');
    if (options.some((o) => !o.text || !o.match_text)) errors.push('every matching pair needs the form left=right');
    if (new Set(options.map((o) => o.match_text)).size !== options.length) errors.push('matching right-hand values must be unique');
  } else if (r.type === 'fill_blank') {
    options = parts.map((p) => ({ text: p, is_correct: true, is_arabic: arabic(p) }));
  } else {
    const correct = new Set(r.correct.split('|').map((s) => s.trim()).filter(Boolean));
    options = parts.map((p, i) => ({ text: p, is_correct: correct.has(String(i + 1)) || correct.has(p), is_arabic: arabic(p) }));
    const n = options.filter((o) => o.is_correct).length;
    if (r.type === 'multiple_choice') { if (parts.length < 3) errors.push('multiple_choice needs at least 3 options'); if (n < 1) errors.push('mark at least one correct option'); }
    else if (r.type === 'true_false') { if (parts.length !== 2) errors.push('true_false needs exactly 2 options'); if (n !== 1) errors.push('mark exactly one correct option'); }
    else { if (parts.length < 2) errors.push('needs at least 2 options'); if (n !== 1) errors.push('mark exactly one correct option (use its number, e.g. 1)'); }
  }
  if (options.length > 12) errors.push('at most 12 options');
  if (errors.length) return { ok: false, errors };
  return { ok: true, payload: { category_id: category_id!, type: r.type, prompt: r.prompt, prompt_arabic: r.prompt_arabic, explanation: r.explanation, reference: r.reference, difficulty: r.difficulty, status: r.status, options } };
}
