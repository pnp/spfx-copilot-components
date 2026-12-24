import fs from 'node:fs';
import path from 'node:path';
import { evidence, openState, startHarness } from './lib-harness.mjs';

/**
 * Captures the Phase 3 visual slice (4 surfaces x 3 widths x 2 themes) from the real components and the real
 * domain service, and fails on runtime errors, horizontal overflow, unnamed controls or hero contrast below WCAG AA.
 */
export const STATES = [
  { id: 'inline-discovery', tool: 'find', mode: 'inline' },
  { id: 'inline-impact', tool: 'show', mode: 'inline' },
  { id: 'inline-log', tool: 'log', mode: 'inline' },
  { id: 'fullscreen-discover', tool: 'find', mode: 'fullscreen' },
  { id: 'fullscreen-my', tool: 'show', mode: 'fullscreen' },
  { id: 'fullscreen-hours-impact', tool: 'show', mode: 'fullscreen', args: { focus: 'hours' } },
  { id: 'fullscreen-log', tool: 'log', mode: 'fullscreen' },
  { id: 'inline-receipt', tool: 'find', mode: 'inline', receipt: true },
  { id: 'fullscreen-receipt', tool: 'find', mode: 'fullscreen', receipt: true }
];
export const WIDTHS = [340, 760, 1440];
export const THEMES = ['light', 'dark'];

/** Pure WCAG helpers, evaluated inside the page so they can read canvas pixels. */
const MEASURE = async (pngBase64, targets) => {
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = 'data:image/png;base64,' + pngBase64;
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return targets.map((t) => {
    let worst = Infinity;
    let sampled = 0;
    const x0 = Math.max(0, Math.floor(t.x + 3));
    const y0 = Math.max(0, Math.floor(t.y + 2));
    const x1 = Math.min(image.width - 1, Math.floor(t.x + t.w - 3));
    const y1 = Math.min(image.height - 1, Math.floor(t.y + t.h - 2));
    for (let y = y0; y <= y1; y += 2) {
      for (let x = x0; x <= x1; x += 2) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        const a = t.fg[3];
        const fr = t.fg[0] * a + d[0] * (1 - a);
        const fgc = t.fg[1] * a + d[1] * (1 - a);
        const fb = t.fg[2] * a + d[2] * (1 - a);
        const l1 = lum(fr, fgc, fb);
        const l2 = lum(d[0], d[1], d[2]);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        if (ratio < worst) worst = ratio;
        sampled++;
      }
    }
    return { name: t.name, text: t.text, fontSize: t.fontSize, bold: t.bold, ratio: sampled ? Math.round(worst * 100) / 100 : undefined, sampled };
  });
};

/** Hero secondary text and chips: hide the glyphs, sample the pixels they sit on, and take the worst-case ratio. */
export async function measureHeroContrast(page) {
  const heroes = page.locator('[data-testid="hero"]:visible');
  const count = await heroes.count();
  const out = [];
  for (let i = 0; i < count; i++) {
    const hero = heroes.nth(i);
    const targets = await hero.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const parse = (css) => {
        const m = css.match(/rgba?\(([^)]+)\)/);
        const p = m[1].split(',').map((v) => parseFloat(v));
        return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
      };
      const list = [];
      const walk = (node, name) => {
        const own = Array.prototype.filter.call(node.childNodes, (n) => n.nodeType === 3 && n.textContent.trim().length > 0);
        if (own.length && node.tagName !== 'BUTTON' && !node.closest('button')) {
          const r = node.getBoundingClientRect();
          const cs = getComputedStyle(node);
          list.push({
            name: name || node.tagName.toLowerCase(),
            text: node.textContent.trim().slice(0, 40),
            x: r.left - box.left,
            y: r.top - box.top,
            w: r.width,
            h: r.height,
            fg: parse(cs.color),
            fontSize: parseFloat(cs.fontSize),
            bold: parseInt(cs.fontWeight, 10) >= 700
          });
        }
        Array.prototype.forEach.call(node.children, (c) => walk(c));
      };
      walk(el);
      return list.map((t, i) => ({ ...t, name: t.name + '#' + i }));
    });
    const style = await page.addStyleTag({
      content: '[data-testid="hero"] * { color: transparent !important; -webkit-text-fill-color: transparent !important; } [data-testid="hero"] svg { opacity: 0 !important; }'
    });
    const png = (await hero.screenshot({ scale: 'css' })).toString('base64');
    await style.evaluate((node) => node.remove());
    const measured = await page.evaluate(`(${MEASURE.toString()})(${JSON.stringify(png)}, ${JSON.stringify(targets)})`);
    const buttons = await hero.evaluate((el) =>
      Array.prototype.map.call(el.querySelectorAll('button'), (b) => {
        const cs = getComputedStyle(b);
        return { text: b.textContent.trim(), fg: cs.color, bg: cs.backgroundColor };
      })
    );
    out.push({ heroIndex: i, text: measured, buttons });
  }
  return out;
}

const ratioOf = (a, b) => {
  const parse = (css) => css.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = ([r, g, bl]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
  const l1 = lum(parse(a));
  const l2 = lum(parse(b));
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
};

export async function run() {
  fs.mkdirSync(evidence, { recursive: true });
  const harness = await startHarness();
  const failures = [];
  const contrast = [];
  const shots = [];
  try {
    for (const state of STATES) {
      for (const theme of THEMES) {
        for (const width of WIDTHS) {
          const label = state.id + '-' + width + '-' + theme;
          const { page, errors } = await openState(harness, { ...state, theme, width, height: state.mode === 'fullscreen' ? 900 : 1000 });
          if (state.receipt) {
            await page.locator('[data-testid="opportunity-card"][aria-label="Community garden day"]').getByRole('button', { name: 'Review sign-up' }).click();
            await page.locator('[data-testid="write-flow"][data-step="review"]').waitFor();
            await page.locator('[data-testid="confirm-write"]').click();
            await page.locator('[data-testid="write-flow"][data-step="receipt"]').waitFor();
          }
          const file = path.join(evidence, label + '.png');
          if (state.receipt && state.mode === 'fullscreen') await page.screenshot({ path: file });
          else await page.locator('#root').screenshot({ path: file });
          shots.push(path.relative(path.resolve(evidence, '..', '..'), file));

          if (errors.length) failures.push(label + ': runtime errors: ' + errors.join(' | '));
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          if (overflow > 1) failures.push(label + ': horizontal overflow of ' + overflow + 'px');

          const unnamed = await page.evaluate(() => {
            const bad = [];
            const visible = (el) => el.getClientRects().length > 0;
            const nameOf = (el) => {
              if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
              const by = el.getAttribute('aria-labelledby');
              if (by) return by.split(' ').map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim();
              if (el.id) {
                const lab = document.querySelector('label[for="' + el.id + '"]');
                if (lab) return lab.textContent.trim();
              }
              const wrap = el.closest('label');
              if (wrap) return wrap.textContent.trim();
              return (el.textContent || '').trim();
            };
            document.querySelectorAll('button, input, select, textarea, [role="tab"], [role="switch"], [role="combobox"]').forEach((el) => {
              if (visible(el) && !nameOf(el)) bad.push(el.tagName.toLowerCase() + (el.getAttribute('data-testid') ? '[' + el.getAttribute('data-testid') + ']' : ''));
            });
            return bad;
          });
          if (unnamed.length) failures.push(label + ': controls without an accessible name: ' + unnamed.join(', '));

          const hero = state.receipt && state.mode === 'fullscreen' ? [] : await measureHeroContrast(page);
          contrast.push({ label, hero });
          hero.forEach((h) => {
            h.text.forEach((t) => {
              const large = t.fontSize >= 24 || (t.fontSize >= 18.66 && t.bold);
              const need = large ? 3 : 4.5;
              if (t.ratio === undefined) failures.push(label + ': could not sample contrast for ' + t.name);
              else if (t.ratio < need) failures.push(label + ': hero text "' + t.text + '" contrast ' + t.ratio + ' < ' + need);
            });
            h.buttons.forEach((b) => {
              const r = ratioOf(b.fg, b.bg);
              b.ratio = r;
              if (r < 4.5) failures.push(label + ': hero button "' + b.text + '" contrast ' + r + ' < 4.5');
            });
          });
          await page.close();
        }
      }
      for (const mode of ['inline', 'fullscreen']) {
        for (const theme of THEMES) {
          const width = mode === 'inline' ? 340 : 1440;
          const label = mode + '-details-' + width + '-' + theme;
          const { page, errors } = await openState(harness, { tool: 'find', mode, theme, width, height: 900 });
          await page.locator('[data-testid="opportunity-card"][aria-label="Community garden day"]').getByRole('button', { name: mode === 'inline' ? 'Show details' : 'View details' }).click();
          await page.locator('[data-testid="detail-dialog"]').waitFor();
          await page.screenshot({ path: path.join(evidence, label + '.png') });
          shots.push(label + '.png');
          if (errors.length) failures.push(label + ': runtime errors: ' + errors.join(' | '));
          if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) failures.push(label + ': horizontal overflow');
          await page.close();
        }
      }
    }
  } finally {
    await harness.close();
  }
  fs.writeFileSync(path.join(evidence, 'contrast.json'), JSON.stringify(contrast, null, 2));

  const lowest = contrast
    .flatMap((c) => c.hero.flatMap((h) => h.text.map((t) => ({ label: c.label, text: t.text, ratio: t.ratio }))))
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 5);
  console.log('Captured ' + shots.length + ' screenshots into ux-review/evidence/');
  console.log('Lowest hero text contrast samples:');
  lowest.forEach((l) => console.log('  ' + l.ratio + '  ' + l.label + '  "' + l.text + '"'));
  if (failures.length) {
    console.error('\nFAILED (' + failures.length + '):');
    failures.forEach((f) => console.error(' - ' + f));
    process.exitCode = 1;
  } else {
    console.log('capture:visual passed');
  }
}

if (import.meta.url === new URL('file:///' + process.argv[1].replace(/\\/g, '/')).href) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
