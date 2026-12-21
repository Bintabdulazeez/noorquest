import { describe, expect, it } from 'vitest';
import { levelForPoints, levelProgress, levelTitle, pointsForLevel } from './levels';
import { encouragement, formatClock, formatDuration, hasArabic } from './utils';
import { friendlyError } from './errors';

describe('levels (must mirror private.level_for_points)', () => {
  it('uses thresholds of 50·n·(n−1)', () => {
    expect([0, 99, 100, 299, 300, 600, 1000].map(levelForPoints)).toEqual([1, 1, 2, 2, 3, 4, 5]);
    expect(pointsForLevel(5)).toBe(1000);
    expect(levelForPoints(-20)).toBe(1);
  });
  it('reports progress to the next level', () => {
    expect(levelProgress(150)).toMatchObject({ level: 2, start: 100, next: 300, toNext: 150, pct: 25 });
    expect(levelTitle(1)).toBe('Seedling');
    expect(levelTitle(99)).toBe('Noor Master');
  });
});

describe('utils', () => {
  it('formats time', () => {
    expect(formatClock(65)).toBe('1:05');
    expect(formatDuration(45)).toMatch(/45s/);
  });
  it('detects Arabic', () => {
    expect(hasArabic('بِسْمِ اللَّهِ')).toBe(true);
    expect(hasArabic('Bismillah')).toBe(false);
  });
  it('is always encouraging', () => {
    for (const pct of [0, 30, 60, 90, 100]) expect(encouragement(pct).title.length).toBeGreaterThan(0);
  });
  it('turns server errors into friendly messages', () => {
    expect(friendlyError({ message: 'new row violates row-level security policy' })).toMatch(/permission/);
    expect(friendlyError({ message: 'Failed to fetch' })).toMatch(/internet/);
    expect(friendlyError({ code: 'PGRST205', message: "Could not find the table 'public.age_groups' in the schema cache" })).toMatch(/migrations/);
    expect(friendlyError({ message: 'Invalid API key' })).toMatch(/VITE_SUPABASE_ANON_KEY/);
    expect(friendlyError({ message: 'Question is not valid: Add a source reference' })).toBe('Please fix: Add a source reference');
  });
});
