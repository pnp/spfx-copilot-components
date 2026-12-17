import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

// Drives the Phase 4 booking and release flows in the tenant-free harness and records screenshots plus JSON evidence.
const root = path.resolve(import.meta.dirname, '..');
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-visual-harness.mjs')], { stdio: 'inherit' });
const site = path.join(root, 'temp', 'ux-review');
const out = path.join(root, 'ux-review', 'evidence', 'phase4');
fs.mkdirSync(out, { recursive: true });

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
const WIDTHS = [340, 760, 1440];
const THEMES = ['light', 'dark'];
const records = [];

async function open(width, theme, params) {
  const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: theme, reducedMotion: 'reduce' });
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') page.errors.push(message.text()); });
  await page.clock.setFixedTime(CLOCK);
  await page.goto(`${base}/?${new URLSearchParams({ theme, date: '2026-12-15', ...params })}`, { waitUntil: 'networkidle' });
  await page.locator('#root button').first().waitFor();
  return page;
}

async function settle(page) {
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
}

async function audit(page) {
  return page.evaluate(() => {
    const unlabelled = [...document.querySelectorAll('#root button, #root input, #root select')].filter(item => !(item.getAttribute('aria-label') || item.textContent.trim() || item.labels?.length || item.getAttribute('aria-labelledby'))).length;
    return { overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, unlabelled };
  });
}

async function shot(page, name, extra = {}) {
  await settle(page);
  const result = { name, ...(await audit(page)), errors: page.errors.slice(), ...extra };
  assert.equal(result.errors.length, 0, `${name}: ${result.errors.join('; ')}`);
  assert.ok(result.overflowX <= 1, `${name}: horizontal overflow ${result.overflowX}`);
  assert.equal(result.unlabelled, 0, `${name}: unlabelled controls`);
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
  records.push(result);
}

const freeBay = (page, extra = '') => page.locator(`button[data-bay-id][aria-label*="free"]:not([aria-label*="partly"])${extra}`).first();

async function pickBay(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  await locator.click();
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const tag = `${width}-${theme}`;
    const wide = width >= 760;

    // Starter 2: Reserve opens fullscreen at bay selection with the draft prefilled, never at review.
    {
      const page = await open(width, theme, { mode: 'fullscreen', intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '12:00' });
      assert.equal(await page.getByRole('complementary', { name: 'Review booking' }).count(), 0, 'must not open at review');
      assert.equal(await page.getByRole('button', { name: 'Confirm booking' }).count(), 0, 'must not offer Confirm before a bay is chosen');
      await page.getByRole('complementary', { name: 'Book a bay' }).waitFor();
      await shot(page, `reserve-select-fullscreen-${tag}`);

      await pickBay(page, freeBay(page, '[aria-label*="EV charging"]'));
      await page.getByRole('button', { name: 'Review booking' }).click();
      await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Confirm booking' }).isEnabled(), true);
      await shot(page, `booking-review-fullscreen-${tag}`);

      await page.getByRole('button', { name: 'Confirm booking' }).click();
      await page.getByRole('complementary', { name: 'Booking receipt' }).waitFor();
      await shot(page, `booking-receipt-fullscreen-${tag}`);

      await page.getByRole('button', { name: 'View my bookings' }).click();
      await page.getByRole('region', { name: 'Next booking' }).waitFor();
      await shot(page, `bookings-after-booking-fullscreen-${tag}`);
      await page.close();
    }

    // EV longer than four hours warns; accessible bays carry a note. Neither blocks the booking.
    {
      const page = await open(width, theme, { mode: 'fullscreen', intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '14:00' });
      await pickBay(page, freeBay(page, '[aria-label*="EV charging"]'));
      await page.getByRole('button', { name: 'Review booking' }).click();
      await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
      assert.ok(await page.getByText(/4 hours|four hours|4 h/i).count() > 0, 'EV over 4h warning missing');
      assert.equal(await page.getByRole('button', { name: 'Confirm booking' }).isEnabled(), true);
      await shot(page, `booking-ev-long-fullscreen-${tag}`);
      await page.close();
    }

    // Conflict with alternatives: a partly free bay cannot hold the whole window.
    {
      const page = await open(width, theme, { mode: 'fullscreen', intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '17:00' });
      const partly = page.locator('button[data-bay-id][aria-label*="partly free"]').first();
      assert.ok(await partly.count() > 0, 'harness needs a partly free bay for the conflict path');
      await pickBay(page, partly);
      await page.getByRole('button', { name: 'Review booking' }).click();
      const alerts = page.getByRole('alert');
      await alerts.first().waitFor();
      const onReview = await page.getByRole('complementary', { name: 'Review booking' }).count();
      assert.equal(await page.getByRole('button', { name: 'Confirm booking' }).count() === 0 || await page.getByRole('button', { name: 'Confirm booking' }).isDisabled(), true, 'Confirm must be blocked on conflict');
      const alternatives = await page.getByRole('list', { name: 'Alternatives' }).getByRole('listitem').count();
      assert.ok(alternatives >= 1 && alternatives <= 3, `alternatives ${alternatives}`);
      await shot(page, `booking-conflict-fullscreen-${tag}`, { alternatives, onReview });

      await page.getByRole('list', { name: 'Alternatives' }).getByRole('button').first().click();
      await page.getByRole('complementary', { name: 'Book a bay' }).waitFor();
      await page.close();
    }

    // Release: two-step confirm, then receipt.
    {
      const page = await open(width, theme, { mode: 'fullscreen', intent: 'bookings' });
      await page.getByRole('region', { name: 'Next booking' }).waitFor();
      await page.getByRole('button', { name: /^Release bay/ }).first().click();
      await page.getByRole('group', { name: 'Confirm release' }).waitFor();
      await shot(page, `release-confirm-fullscreen-${tag}`);
      await page.getByRole('group', { name: 'Confirm release' }).getByRole('button', { name: /Release bay/ }).click();
      await page.getByText(/PW-\d{6}-\d{4}/).first().waitFor();
      await shot(page, `release-receipt-fullscreen-${tag}`);
      await page.close();
    }

    // Phase 5: second-booking warning (demo user already holds L-C03 on 15 Dec).
    {
      const page = await open(width, theme, { mode: 'fullscreen', intent: 'reserve', bayType: 'ev', startTime: '14:00', endTime: '16:00' });
      await pickBay(page, freeBay(page, '[aria-label*="EV charging"]'));
      await page.getByRole('button', { name: 'Review booking' }).click();
      await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
      assert.ok(await page.getByText(/You already hold bay/).count() > 0, 'second-booking warning missing');
      assert.equal(await page.getByRole('button', { name: 'Confirm booking' }).isEnabled(), true, 'warning must not block');
      await shot(page, `booking-own-warning-fullscreen-${tag}`);
      await page.close();
    }

    // Phase 5: Insights chart and table, then Check day returns to availability.
    {
      const page = await open(width, theme, { mode: 'fullscreen' });
      await page.getByRole('tab', { name: 'Insights' }).click();
      await page.getByRole('region', { name: 'Parking insight' }).waitFor();
      await page.getByRole('list', { name: 'Booked share per day' }).waitFor();
      await shot(page, `insights-chart-fullscreen-${tag}`);
      await page.getByRole('button', { name: 'Table', exact: true }).click();
      await page.getByRole('table').waitFor();
      await shot(page, `insights-table-fullscreen-${tag}`);
      await page.getByRole('button', { name: 'Chart', exact: true }).click();
      await page.getByRole('button', { name: /^Check / }).first().click();
      await page.getByRole('tab', { name: 'Availability', selected: true }).waitFor();
      await page.close();
    }

    // Phase 5: Reset demo data restores the seed after a booking is released.
    {
      const page = await open(width, theme, { mode: 'fullscreen', intent: 'bookings' });
      await page.getByRole('region', { name: 'Next booking' }).waitFor();
      await page.getByRole('button', { name: /^Release bay/ }).first().click();
      await page.getByRole('group', { name: 'Confirm release' }).getByRole('button', { name: /Release bay/ }).click();
      await page.getByText(/PW-\d{6}-\d{4}/).first().waitFor();
      await page.getByRole('button', { name: 'Reset demo data' }).click();
      await shot(page, `reset-confirm-fullscreen-${tag}`);
      await page.getByRole('group', { name: 'Confirm reset' }).getByRole('button', { name: 'Reset' }).click();
      await page.getByRole('region', { name: 'Next booking' }).waitFor();
      await page.close();
    }

    // Cancel, reached by clicking: the draft is abandoned and the user sees a cancelled state, never a silent no-op.
    for (const mode of ['fullscreen', 'inline']) {
      const page = await open(width, theme, { mode, intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '12:00' });
      if (mode === 'fullscreen') await pickBay(page, freeBay(page, '[aria-label*="EV charging"]'));
      else await page.locator('button[aria-label^="Choose bay"]').first().click();
      const panel = page.getByRole('complementary', { name: 'Book a bay' });
      await panel.waitFor();
      await panel.getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('status', { name: 'Booking cancelled' }).waitFor();
      assert.equal(await panel.count(), 0, 'Cancel must remove the booking panel');
      await shot(page, `booking-cancelled-${mode}-${tag}`);
      await page.close();
    }

    // Inline cards.
    for (const [name, params] of [
      ['reserve-inline', { intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '12:00' }],
      ['bookings-inline', { intent: 'bookings' }],
      ['compare-inline', { focus: 'compare', date: '2026-12-18', location: '' }]
    ]) {
      const page = await open(width, theme, { mode: 'inline', ...params });
      await shot(page, `${name}-${tag}`);
      await page.close();
    }

    // Compare focus in the workspace.
    {
      const page = await open(width, theme, { mode: 'fullscreen', focus: 'compare', date: '2026-12-18', location: '' });
      await shot(page, `compare-fullscreen-${tag}`);
      await page.close();
    }

    // Inline reserve -> pick a suggested bay -> review -> expand: the draft and bay survive the reload.
    if (!wide || width === 760) {
      const page = await open(width, theme, { mode: 'inline', intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '12:00' });
      const suggestion = page.locator('button[aria-label^="Choose bay"]').first();
      if (await suggestion.count()) {
        const label = await suggestion.getAttribute('aria-label');
        const code = label.match(/Choose bay (\S+?),/)[1];
        await suggestion.click();
        await page.getByRole('button', { name: 'Open full workspace' }).click();
        await page.waitForURL(/mode=fullscreen/);
        await page.getByRole('complementary', { name: 'Book a bay' }).waitFor();
        assert.ok(await page.getByText(code).count() > 0, `bay ${code} lost across inline -> fullscreen`);
        await shot(page, `session-survives-fullscreen-${tag}`, { bay: code });
      }
      await page.close();
    }
  }
}

await browser.close();
server.close();
fs.writeFileSync(path.join(out, 'phase4-flow-evidence.json'), JSON.stringify({ clock: CLOCK.toISOString(), records }, null, 2));
console.log(`Captured ${records.length} flow states with no page errors, overflow or unlabelled controls.`);
