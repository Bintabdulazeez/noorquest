// Renders the PWA icons from the brand mark. Run: node scripts/make-icons.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const star = (scale) => `<g transform="translate(32 32) scale(${scale})"><rect x="-14" y="-14" width="28" height="28" rx="3" fill="#F2B84B"/><rect x="-14" y="-14" width="28" height="28" rx="3" fill="#F2B84B" transform="rotate(45)"/><circle r="8" fill="#30204F"/><circle r="4.5" fill="#FFF4E5"/></g>`;
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#30204F"/>${star(1)}</svg>`;
// Maskable icons need the artwork inside the central 80% safe zone on a full-bleed background.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#30204F"/>${star(0.78)}</svg>`;
const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#30204F"/>${star(0.9)}</svg>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
for (const [name, svg, size] of [['pwa-192.png', rounded, 192], ['pwa-512.png', rounded, 512], ['pwa-maskable-512.png', maskable, 512], ['apple-touch-icon.png', square, 180]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.locator('svg').screenshot({ path: path.join(pub, name), omitBackground: true });
  console.log('wrote', name);
}
await browser.close();
