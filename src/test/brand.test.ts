// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

// Brand rule: no green anywhere in the UI.
const root = path.resolve(__dirname, '..');
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css|html|svg)$/.test(f) && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx') && !p.includes('database.types') ? [p] : [];
  });
}
function hue(hex: string) {
  const n = hex.length === 4 ? hex.slice(1).split('').map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = n.map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l = (max + min) / 2;
  return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(2 * l - 1)) };
}

describe('brand colours', () => {
  const all = [...files(root), path.resolve(root, '../index.html'), path.resolve(root, '../vite.config.ts')];
  it('uses no green Tailwind utilities', () => {
    for (const f of all) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke|from|to|via|accent|outline|shadow|decoration)-(?:green|emerald|lime|teal)-/);
  });
  it('uses no green hex colours', () => {
    for (const f of all) {
      for (const m of readFileSync(f, 'utf8').matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
        const { h, s } = hue(m[0]);
        expect(s > 0.2 && h > 70 && h < 170, `${m[0]} in ${path.relative(root, f)}`).toBe(false);
      }
    }
  });
});
