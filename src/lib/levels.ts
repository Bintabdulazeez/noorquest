// Mirrors private.level_for_points in the database: level n starts at 50·n·(n−1) points.
export function levelForPoints(points: number) {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * Math.max(points, 0)) / 100)) / 2));
}
export function pointsForLevel(level: number) {
  return 50 * level * (level - 1);
}
export function levelProgress(points: number) {
  const level = levelForPoints(points);
  const start = pointsForLevel(level);
  const next = pointsForLevel(level + 1);
  return { level, start, next, toNext: next - points, pct: Math.round(((points - start) / (next - start)) * 100) };
}
const TITLES = ['Seedling', 'Seeker', 'Explorer', 'Learner', 'Achiever', 'Scholar in Training', 'Bright Scholar', 'Guiding Star', 'Lantern of Knowledge', 'Noor Master'];
export function levelTitle(level: number) {
  return TITLES[Math.min(level, TITLES.length) - 1];
}
