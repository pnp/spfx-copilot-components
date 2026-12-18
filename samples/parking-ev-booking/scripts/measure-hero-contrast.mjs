import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

// Measures the real rendered contrast of the hero text (worst pixel behind each element's box, text hidden)
// and checks the layout at the widths that correspond to 200% browser zoom.
const root = path.resolve(import.meta.dirname, '..');
if (!process.argv.includes('--no-build')) {
  execFileSync(process.execPath, [path.join(root, 'scripts', 'build-visual-harness.mjs')], { stdio: 'inherit' });
}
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
const CLOCK = new Date('2026-12-14T10:07:00Z');

const TARGETS = {
  eyebrow: /·/,
  count: /^\d+$/,
  label: /^(bays free|EV bays free|accessible bays free)$/,
  sub: /partly free|Nothing left/,
  ringBasis: /^\d+ of \d+ bays free$/,
  ringPercent: /^\d+%$/,
  chipEv: /of \d+ EV free/,
  chipAccessible: /of \d+ accessible free/,
  ticketCode: /^[A-Z]-[A-Z]\d+$/,
  ticketTitle: /^Your bay/,
  ticketDetail: /Zone [A-Z]/,
  ticketView: /^View$/
};

async function measure(spec) {
  const { name, mode, theme, width } = spec;
  const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: theme, reducedMotion: 'reduce' });
  try {
    await page.clock.setFixedTime(CLOCK);
    await page.goto(`${base}/?${new URLSearchParams({ mode, theme, date: '2026-12-15' })}`, { waitUntil: 'networkidle' });
    await page.locator('section[aria-label$="availability"]').waitFor();
    await page.evaluate(async () => { await document.fonts.ready; });
    const items = await page.evaluate(targets => {
      const hero = document.querySelector('section[aria-label$="availability"]');
      const box = hero.getBoundingClientRect();
      const found = [];
      const parse = text => (text.match(/[\d.]+/g) || []).map(Number);
      const candidates = [...hero.querySelectorAll('span, p, text, button')];
      Object.entries(targets).forEach(([key, [source, flags]]) => {
        const regex = new RegExp(source, flags);
        const element = candidates.find(item => {
          const own = [...item.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim();
          return own && regex.test(own) && getComputedStyle(item).display !== 'none' && item.getAttribute('aria-live') === null;
        });
        if (!element) return;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const isSvg = element instanceof SVGElement;
        const colour = isSvg ? style.fill : style.color;
        const channels = parse(colour.replace(/^color\(srgb/, 'rgb(').replace(/\//, ','));
        const scale = colour.startsWith('color(') ? 255 : 1;
        found.push({
          key,
          text: element.textContent.trim().slice(0, 40),
          fontSize: parseFloat(style.fontSize),
          fontWeight: style.fontWeight,
          color: [channels[0] * scale, channels[1] * scale, channels[2] * scale],
          rect: { x: rect.x - box.x, y: rect.y - box.y, w: rect.width, h: rect.height }
        });
      });
      return { items: found, box: { x: box.x, y: box.y + window.scrollY, w: box.width, h: box.height } };
    }, Object.fromEntries(Object.entries(TARGETS).map(([key, regex]) => [key, [regex.source, regex.flags]])));
    await page.addStyleTag({ content: 'section[aria-label$="availability"] * { color: transparent !important; } section[aria-label$="availability"] svg text { fill: transparent !important; }' });
    const hero = page.locator('section[aria-label$="availability"]');
    const png = await hero.screenshot({ animations: 'disabled' });
    const results = await page.evaluate(async ({ data, found }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const lum = ([r, g, b]) => { const c = [r, g, b].map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      return found.items.map(item => {
        const x = Math.max(0, Math.floor(item.rect.x));
        const y = Math.max(0, Math.floor(item.rect.y));
        const w = Math.max(1, Math.min(image.width - x, Math.ceil(item.rect.w)));
        const h = Math.max(1, Math.min(image.height - y, Math.ceil(item.rect.h)));
        const pixels = context.getImageData(x, y, w, h).data;
        const fg = lum(item.color);
        let worst = 99;
        for (let i = 0; i < pixels.length; i += 4) {
          const bg = lum([pixels[i], pixels[i + 1], pixels[i + 2]]);
          const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
          if (ratio < worst) worst = ratio;
        }
        return { key: item.key, text: item.text, fontSize: item.fontSize, fontWeight: item.fontWeight, contrast: Math.round(worst * 100) / 100 };
      });
    }, { data: png.toString('base64'), found: items });
    return { name, mode, theme, width, results };
  } finally { await page.close(); }
}

async function zoomCheck(spec) {
  const { name, mode, theme, width } = spec;
  const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme: theme, reducedMotion: 'reduce' });
  try {
    await page.clock.setFixedTime(CLOCK);
    await page.goto(`${base}/?${new URLSearchParams({ mode, theme, date: '2026-12-15' })}`, { waitUntil: 'networkidle' });
    await page.locator('section[aria-label$="availability"]').waitFor();
    await page.evaluate(async () => { await document.fonts.ready; });
    const report = await page.evaluate(() => {
      const hero = document.querySelector('section[aria-label$="availability"]');
      const heroBox = hero.getBoundingClientRect();
      const clipped = [...document.querySelectorAll('span, p, button, h2, h3')].filter(item => {
        if (!item.textContent.trim() || item.children.length > 6) return false;
        const rect = item.getBoundingClientRect();
        return rect.width > 0 && (rect.right > innerWidth + 1 || rect.left < -1);
      }).map(item => item.textContent.trim().slice(0, 30));
      const heroOverflow = [...hero.querySelectorAll('*')].filter(item => {
        if (item.closest('svg') && item.tagName !== 'svg') return false;
        const rect = item.getBoundingClientRect();
        return rect.width > 0 && item.textContent.trim() && (rect.right > heroBox.right + 1 || rect.left < heroBox.left - 1);
      }).map(item => item.textContent.trim().slice(0, 30));
      return { overflowX: document.documentElement.scrollWidth > innerWidth + 1, clipped, heroOverflow };
    });
    await page.screenshot({ path: path.join(evidence, `${name}.png`), fullPage: true, animations: 'disabled' });
    return { name, mode, theme, width, ...report };
  } finally { await page.close(); }
}

const contrast = [];
const zoom = [];
try {
  for (const theme of ['light', 'dark']) {
    for (const [mode, width] of [['inline', 340], ['inline', 760], ['fullscreen', 1440]]) {
      contrast.push(await measure({ name: `${mode}-${width}-${theme}`, mode, theme, width }));
    }
    // 200% browser zoom halves the CSS viewport: 760 -> 380, 1440 -> 720.
    for (const [mode, width] of [['inline', 380], ['fullscreen', 720]]) {
      zoom.push(await zoomCheck({ name: `zoom200-${mode}-${width * 2}-${theme}`, mode, theme, width }));
    }
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

const failures = [];
for (const entry of contrast) {
  for (const item of entry.results) {
    const large = item.fontSize >= 24 || (item.fontSize >= 18.66 && Number(item.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    if (item.contrast < need) failures.push(`${entry.name} ${item.key} ${item.contrast} < ${need}`);
  }
}
for (const entry of zoom) {
  if (entry.overflowX || entry.clipped.length || entry.heroOverflow.length) failures.push(`${entry.name} ${JSON.stringify(entry)}`);
}
fs.writeFileSync(path.join(evidence, 'hero-contrast.json'), `${JSON.stringify({ clock: CLOCK.toISOString(), contrast, zoom }, null, 2)}\n`);
for (const entry of contrast) {
  console.log(`${entry.name}: ${entry.results.map(item => `${item.key}=${item.contrast}`).join('  ')}`);
}
for (const entry of zoom) {
  console.log(`${entry.name}: overflowX=${entry.overflowX} clipped=${entry.clipped.length} heroOverflow=${entry.heroOverflow.length}`);
}
assert.deepEqual(failures, [], `Hero contrast/zoom failures:\n${failures.join('\n')}`);
console.log('Hero contrast and 200% zoom checks passed.');
