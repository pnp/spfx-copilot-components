import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-visual-harness.mjs')], { stdio: 'inherit' });
const site = path.join(root, 'temp', 'ux-review');
const evidence = path.join(root, 'ux-review', 'evidence');
fs.mkdirSync(evidence, { recursive: true });

const server = http.createServer((request, response) => {
  const pathname = new URL(request.url || '/', 'http://localhost').pathname;
  const file = path.resolve(site, pathname === '/' ? 'index.html' : pathname.slice(1));
  if (!file.startsWith(`${site}${path.sep}`) || !fs.existsSync(file)) { response.writeHead(404); response.end('Not found'); return; }
  response.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'text/html');
  fs.createReadStream(file).pipe(response);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const records = [];

// Monday 14 Dec 2026; the requested date is tomorrow so the booking ticket and EV story show.
const CLOCK = new Date('2026-12-14T10:07:00Z');

async function capture(spec) {
  const { name, mode, theme, width, params = {}, select, view, filters = [], tab } = spec;
  const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: theme, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  try {
    await page.clock.setFixedTime(CLOCK);
    await page.goto(`${base}/?${new URLSearchParams({ mode, theme, date: '2026-12-15', ...params })}`, { waitUntil: 'networkidle' });
    await page.locator('section[aria-label$="availability"]').waitFor();
    if (tab) await page.getByRole('tab', { name: tab }).click();
    for (const filter of filters) await page.getByRole('button', { name: filter, exact: true }).click();
    if (view) await page.getByRole('button', { name: view, exact: true }).click();
    if (select) {
      const target = page.locator('button[data-bay-id][aria-label*="EV charging"][aria-label*="free"]').first();
      await target.scrollIntoViewIfNeeded();
      await target.click();
      await page.locator('aside[aria-label^="Details for bay"]').waitFor();
    }
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await page.keyboard.press('Tab');
    const audit = await page.evaluate(() => {
      const parseA = text => (text.match(/(?:rgba?|color)\(([^)]+)\)/g) || []).map(item => {
        const isColor = item.startsWith('color(');
        const parts = item.replace(/^(?:rgba?|color)\(|\)$/g, '').replace(/^srgb\s*/, '').split(/[,\s/]+/).filter(Boolean).map(Number);
        const scale = isColor ? 255 : 1;
        return [parts[0] * scale, parts[1] * scale, parts[2] * scale, parts.length > 3 ? parts[3] : 1];
      });
      const parse = text => parseA(text).filter(parts => parts[3] > 0).map(parts => parts.slice(0, 3));
      const lum = ([r, g, b]) => { const c = [r, g, b].map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
      const hero = document.querySelector('section[aria-label$="availability"]');
      let heroContrast;
      if (hero) {
        const style = getComputedStyle(hero);
        const text = parse(style.color)[0];
        const stops = parse(style.backgroundImage);
        heroContrast = Math.min(...stops.map(stop => ratio(text, stop)));
      }
      const tileContrast = {};
      document.querySelectorAll('[data-bay-id], div[role="img"][aria-label^="Bay"]').forEach(tile => {
        const style = getComputedStyle(tile);
        if (!parse(style.backgroundColor).length) return;
        const key = (tile.getAttribute('aria-label').match(/partly free|free|booked|yours|out of service/) || ['other'])[0];
        const value = ratio(parse(style.color)[0], parse(style.backgroundColor)[0]);
        tileContrast[key] = Math.min(tileContrast[key] ?? 99, value);
      });
      const heroSurfaces = {};
      let ringArc;
      if (hero) {
        const stops = parse(getComputedStyle(hero).backgroundImage);
        const arc = hero.querySelector('svg[role="img"] path:nth-of-type(2)');
        if (arc) {
          const fill = parse(getComputedStyle(arc).fill)[0];
          // The ring sits on a 55% pressed-brand disc over the gradient, roughly 75% of the way along it.
          const grad = stops[0].map((value, index) => 0.25 * value + 0.75 * stops[stops.length - 1][index]);
          const local = stops[stops.length - 1].map((value, index) => 0.55 * value + 0.45 * grad[index]);
          ringArc = { min: Math.round(ratio(fill, local) * 100) / 100, max: Math.round(Math.max(...stops.map(stop => ratio(fill, stop))) * 100) / 100 };
        }
        // Glass surfaces are composited over the lighter gradient stop (worst case for white text).
        const base = stops[0];
        hero.querySelectorAll('span, button, div').forEach(item => {
          const style = getComputedStyle(item);
          const raw = parseA(style.backgroundColor)[0];
          if (!raw || raw[3] === 0 || !item.textContent.trim() || item.children.length > 4) return;
          const bg = raw.slice(0, 3).map((value, index) => raw[3] * value + (1 - raw[3]) * base[index]);
          const label = item.className.split(' ').pop() || item.tagName;
          heroSurfaces[label] = Math.round(ratio(parse(style.color)[0], bg) * 100) / 100;
        });
      }
      const contentHeight = hero ? Math.round(hero.parentElement.getBoundingClientRect().height) : undefined;
      return {
        contentHeight,
        ringArcContrast: ringArc,
        heroSurfaceContrast: heroSurfaces,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        brokenImages: [...document.images].filter(image => !image.complete || !image.naturalWidth).length,
        focus: document.activeElement !== document.body,
        inputsLabeled: [...document.querySelectorAll('input,select,textarea,button')].every(item => item.textContent?.trim() || item.labels?.length || item.getAttribute('aria-label') || item.getAttribute('aria-labelledby')),
        heroContrast: heroContrast === undefined ? undefined : Math.round(heroContrast * 100) / 100,
        tileContrast: Object.fromEntries(Object.entries(tileContrast).map(([k, v]) => [k, Math.round(v * 100) / 100]))
      };
    });
    assert.deepEqual(errors, [], `Runtime/page errors in ${name}`);
    assert(!audit.overflow && !audit.brokenImages && (audit.focus || tab) && audit.inputsLabeled && (audit.ringArcContrast?.min ?? 3) >= 3, JSON.stringify({ name, audit }));
    const filename = `${name}.png`;
    const bytes = await page.screenshot({ path: path.join(evidence, filename), fullPage: true, animations: 'disabled' });
    records.push({ name, mode, theme, width, selected: !!select, view: view || 'Plan', filename, capturedWidth: bytes.readUInt32BE(16), capturedHeight: bytes.readUInt32BE(20), sha256: crypto.createHash('sha256').update(bytes).digest('hex'), ...audit, runtimeErrors: 0 });
  } finally { await page.close(); }
}

try {
  for (const theme of ['light', 'dark']) {
    for (const width of [340, 760, 1440]) {
      await capture({ name: `inline-${width}-${theme}`, mode: 'inline', theme, width });
      await capture({ name: `fullscreen-${width}-${theme}`, mode: 'fullscreen', theme, width, select: true });
    }
  }
  const extras = [
    { name: 'extra-fullscreen-760-light-no-selection', mode: 'fullscreen', theme: 'light', width: 760 },
    { name: 'extra-fullscreen-340-light-no-selection', mode: 'fullscreen', theme: 'light', width: 340 },
    { name: 'extra-fullscreen-1440-light-list', mode: 'fullscreen', theme: 'light', width: 1440, view: 'List' },
    { name: 'extra-fullscreen-1440-light-empty', mode: 'fullscreen', theme: 'light', width: 1440, filters: ['EV', 'Accessible'] },
    { name: 'extra-fullscreen-1440-light-placeholder', mode: 'fullscreen', theme: 'light', width: 1440, tab: 'My bookings' },
    { name: 'extra-inline-760-light-edinburgh', mode: 'inline', theme: 'light', width: 760, params: { location: 'Edinburgh' } },
    { name: 'extra-inline-760-light-ev-focus', mode: 'inline', theme: 'light', width: 760, params: { focus: 'ev', evOnly: '1' } }
  ];
  for (const spec of extras) await capture(spec);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
const required = records.filter(record => !record.name.startsWith('extra-'));
assert.equal(required.length, 12);
const report = { generatedAt: new Date().toISOString(), react: '18.3.1', clock: CLOCK.toISOString(), required: required.length, extras: records.length - required.length, failures: 0, records };
fs.writeFileSync(path.join(evidence, 'phase3-visual-evidence.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`Validated ${records.length} ParkWise states (12 required) with zero runtime, image, label or overflow failures.`);
