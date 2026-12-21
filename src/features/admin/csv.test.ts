import { describe, expect, it } from 'vitest';
import Papa from 'papaparse';
import { CSV_TEMPLATE, parseRow } from './csv';

const cats = new Map([['quran', 'c1'], ['tawheed', 'c2'], ['fiqh', 'c3'], ['hadith', 'c4']]);
const base = { type: 'single_choice', prompt: 'How many surahs?', options: '114|100', correct: '1', explanation: 'There are 114.', reference: 'The Mushaf', category_slug: 'quran' };

describe('CSV question import', () => {
  it('accepts every row of the downloadable template', () => {
    const rows = Papa.parse<Record<string, string>>(CSV_TEMPLATE, { header: true, skipEmptyLines: true }).data;
    expect(rows).toHaveLength(6);
    for (const r of rows) expect(parseRow(r, cats)).toMatchObject({ ok: true });
  });
  it('maps correct answers by number or text', () => {
    const byText = parseRow({ ...base, correct: '114' }, cats);
    expect(byText.ok && byText.payload.options.map((o) => o.is_correct)).toEqual([true, false]);
  });
  it('parses matching pairs and Arabic options', () => {
    const r = parseRow({ ...base, type: 'matching', options: 'Fajr=2|Maghrib=3', correct: '' }, cats);
    expect(r.ok && r.payload.options).toEqual([
      { text: 'Fajr', match_text: '2', is_correct: false, is_arabic: false },
      { text: 'Maghrib', match_text: '3', is_correct: false, is_arabic: false },
    ]);
    const ar = parseRow({ ...base, type: 'arabic_completion', options: 'الْعَالَمِينَ|النَّاسِ' }, cats);
    expect(ar.ok && ar.payload.options[0].is_arabic).toBe(true);
  });
  it('reports clear errors', () => {
    const cases: [Record<string, string>, RegExp][] = [
      [{ ...base, type: 'essay' }, /type must be/],
      [{ ...base, category_slug: 'nope' }, /unknown category_slug/],
      [{ ...base, correct: '' }, /exactly one correct/],
      [{ ...base, type: 'true_false', options: 'True|False|Maybe' }, /exactly 2 options/],
      [{ ...base, type: 'matching', options: 'a=1|b=1' }, /unique/],
      [{ ...base, type: 'matching', options: 'a=1|b' }, /left=right/],
      [{ ...base, explanation: '' }, /explanation is required/],
      [{ ...base, status: 'approved' }, /draft or under_review/],
    ];
    for (const [row, msg] of cases) {
      const r = parseRow(row, cats);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.join(' ')).toMatch(msg);
    }
  });
  it('does not let an import self-approve content', () => {
    const r = parseRow({ ...base, status: 'under_review' }, cats);
    expect(r.ok && r.payload.status).toBe('under_review');
  });
});
