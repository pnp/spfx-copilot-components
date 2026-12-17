import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

// Activates every interactive control in the tenant-free harness, inline and fullscreen, and asserts the state change each one promises.
const root = path.resolve(import.meta.dirname, '..');
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-visual-harness.mjs')], { stdio: 'inherit' });
const site = path.join(root, 'temp', 'ux-review');
const out = path.join(root, 'ux-review', 'evidence', 'audit');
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
const exercised = [];

async function open(width, mode, params = {}) {
  const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  page.errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => page.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') page.errors.push(message.text()); });
  await page.clock.setFixedTime(CLOCK);
  await page.goto(`${base}/?${new URLSearchParams({ ...(mode === 'fullscreen' ? { mode } : {}), date: '2026-12-15', ...params })}`, { waitUntil: 'networkidle' });
  await page.locator('#root button').first().waitFor();
  return page;
}

const freeBay = (page, extra = '') => page.locator(`button[data-bay-id][aria-label*="free"]:not([aria-label*="partly"])${extra}`).first();
const bayPanel = page => page.getByRole('complementary', { name: 'Book a bay' });
const cancelled = page => page.getByRole('status', { name: 'Booking cancelled' });
const followUps = page => page.evaluate(() => window.__followUps.slice());

async function scenario(label, width, mode, params, body) {
  const page = await open(width, mode, params);
  try {
    await body(page);
    assert.equal(page.errors.length, 0, `${label}: ${page.errors.join('; ')}`);
    exercised.push({ scenario: label, mode, width });
  } catch (error) {
    error.message = `[${label} | ${mode} ${width}px] ${error.message}`;
    throw error;
  } finally {
    await page.close();
  }
}

const reserve = { intent: 'reserve', bayType: 'ev', startTime: '08:00', endTime: '12:00' };

// Inline reserve helpers: pick a suggestion so a bay is chosen.
async function inlinePick(page) {
  await page.locator('button[aria-label^="Choose bay"]').first().click();
  await page.getByRole('button', { name: 'Choose a different bay' }).waitFor();
}

for (const [mode, width] of [['inline', 340], ['inline', 760], ['fullscreen', 760], ['fullscreen', 1440]]) {
  const inline = mode === 'inline';

  // Cancel at step 1 abandons the draft with visible feedback, and a restored session must not undo it.
  await scenario('cancel at bay selection', width, mode, reserve, async page => {
    if (inline) await inlinePick(page); else await freeBay(page, '[aria-label*="EV charging"]').click();
    await bayPanel(page).waitFor();
    await bayPanel(page).getByRole('button', { name: 'Cancel' }).click();
    await cancelled(page).waitFor();
    assert.equal(await bayPanel(page).count(), 0, 'booking panel must be gone after Cancel');
    assert.equal(await page.getByRole('button', { name: 'Review booking' }).count(), 0, 'no Review after Cancel');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#root button').first().waitFor();
    assert.equal(await bayPanel(page).count(), 0, 'a restored session must not bring the draft back');
    assert.ok(inline ? await cancelled(page).count() > 0 : true, 'inline keeps the cancelled state after reload');
  });

  // Cancel from review.
  await scenario('cancel at review', width, mode, reserve, async page => {
    if (inline) await inlinePick(page); else await freeBay(page, '[aria-label*="EV charging"]').click();
    await page.getByRole('button', { name: 'Review booking' }).click();
    const review = page.getByRole('complementary', { name: 'Review booking' });
    await review.waitFor();
    await review.getByRole('button', { name: 'Cancel' }).click();
    await cancelled(page).waitFor();
    assert.equal(await page.getByRole('complementary', { name: 'Review booking' }).count(), 0, 'review must be gone after Cancel');
    assert.equal(await page.getByRole('button', { name: 'Confirm booking' }).count(), 0, 'no Confirm after Cancel');
  });

  // A cancelled flow can be started again, and the notice leaves with it.
  await scenario('start again after cancel', width, mode, reserve, async page => {
    if (inline) {
      await inlinePick(page);
      await bayPanel(page).getByRole('button', { name: 'Cancel' }).click();
      await cancelled(page).waitFor();
      await page.getByRole('button', { name: 'Start again' }).click();
      await bayPanel(page).waitFor();
      assert.equal(await cancelled(page).count(), 0, 'notice must clear when the flow restarts');
    } else {
      await freeBay(page, '[aria-label*="EV charging"]').click();
      await bayPanel(page).getByRole('button', { name: 'Cancel' }).click();
      await cancelled(page).waitFor();
      await cancelled(page).getByRole('button', { name: 'Dismiss' }).click();
      assert.equal(await cancelled(page).count(), 0, 'Dismiss must clear the notice');
      await freeBay(page).click();
      await page.getByRole('button', { name: 'Book this bay' }).click();
      await bayPanel(page).waitFor();
      assert.equal(await cancelled(page).count(), 0, 'notice must clear when booking restarts');
    }
  });
}

// Inline availability card.
for (const width of [340, 760]) {
  await scenario('inline availability: expand icon opens the workspace', width, 'inline', {}, async page => {
    await page.getByRole('button', { name: 'Open full workspace' }).first().click();
    await page.waitForURL(/mode=fullscreen/);
    await page.getByRole('tab', { name: 'Availability', selected: true }).waitFor();
  });
  await scenario('inline availability: Book a bay opens the booking panel in fullscreen', width, 'inline', {}, async page => {
    await page.getByRole('button', { name: 'Book a bay' }).click();
    await page.waitForURL(/mode=fullscreen/);
    await bayPanel(page).waitFor();
  });
  await scenario('inline availability: ticket opens the workspace', width, 'inline', {}, async page => {
    const ticket = page.getByRole('button', { name: /^View your bay/ });
    assert.ok(await ticket.count() > 0, 'ticket affordance missing');
    await ticket.first().click();
    await page.waitForURL(/mode=fullscreen/);
  });
  await scenario('inline compare: office cards switch the office', width, 'inline', { focus: 'compare', date: '2026-12-18', location: '' }, async page => {
    const cards = page.locator('button[aria-pressed]').filter({ hasText: /bays free|of \d+ free/ });
    assert.ok(await cards.count() >= 2, 'comparison cards missing');
    const second = cards.nth(1);
    await second.click();
    await page.waitForTimeout(100);
    assert.equal(await cards.nth(1).getAttribute('aria-pressed'), 'true', 'picked office must be marked');
  });
}
await scenario('inline availability 340: Show/Hide bay plan', 340, 'inline', {}, async page => {
  const toggle = page.getByRole('button', { name: /bay plan$/ });
  const before = await toggle.getAttribute('aria-expanded');
  await toggle.click();
  assert.notEqual(await toggle.getAttribute('aria-expanded'), before, 'plan toggle must flip');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), before, 'plan toggle must flip back');
});

// Inline reserve.
for (const width of [340, 760]) {
  await scenario('inline reserve: suggestion, change bay, selects, review, edit', width, 'inline', reserve, async page => {
    await inlinePick(page);
    await bayPanel(page).getByRole('button', { name: 'Choose a different bay' }).click();
    await page.locator('button[aria-label^="Choose bay"]').first().waitFor();
    await inlinePick(page);
    const date = bayPanel(page).getByLabel('Date');
    const options = await date.locator('option').evaluateAll(list => list.map(item => item.value));
    const original = await date.inputValue();
    await date.selectOption(options.find(value => value !== original));
    assert.notEqual(await date.inputValue(), original, 'date select must change');
    await date.selectOption(original);
    assert.equal(await date.inputValue(), original, 'date select must change back');
    const end = bayPanel(page).getByLabel('End');
    const ends = await end.locator('option').evaluateAll(list => list.map(item => item.value));
    const endOriginal = await end.inputValue();
    await end.selectOption(ends.find(value => value !== endOriginal));
    assert.notEqual(await end.inputValue(), endOriginal, 'end select must change');
    await end.selectOption(endOriginal);
    const start = bayPanel(page).getByLabel('Start');
    const starts = await start.locator('option').evaluateAll(list => list.map(item => item.value));
    const startOriginal = await start.inputValue();
    await start.selectOption(starts.find(value => value !== startOriginal));
    assert.notEqual(await start.inputValue(), startOriginal, 'start select must change');
    await start.selectOption(startOriginal);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
    await page.getByRole('button', { name: 'Edit' }).click();
    await bayPanel(page).waitFor();
  });
  await scenario('inline reserve: confirm, receipt actions', width, 'inline', reserve, async page => {
    await inlinePick(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
    await page.getByLabel('Vehicle registration').fill('PW12 DEM');
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    const receipt = page.getByRole('complementary', { name: 'Booking receipt' });
    await receipt.waitFor();
    await receipt.getByRole('button', { name: 'Suggest a reminder' }).click();
    await receipt.getByRole('button', { name: 'Reminder suggestion sent' }).waitFor();
    assert.equal((await followUps(page)).length, 1, 'reminder must send exactly one follow-up');
    await receipt.getByRole('button', { name: 'Book another' }).click();
    await bayPanel(page).waitFor();
    assert.equal(await page.getByRole('complementary', { name: 'Booking receipt' }).count(), 0, 'Book another must leave the receipt');
  });
  await scenario('inline reserve: receipt View my bookings opens bookings in fullscreen', width, 'inline', reserve, async page => {
    await inlinePick(page);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await page.getByRole('button', { name: 'View my bookings' }).click();
    await page.waitForURL(/mode=fullscreen/);
    await page.getByRole('tab', { name: 'My bookings', selected: true }).waitFor();
  });
  await scenario('inline reserve: expand icon keeps the draft', width, 'inline', reserve, async page => {
    await inlinePick(page);
    await page.getByRole('button', { name: 'Open full workspace' }).click();
    await page.waitForURL(/mode=fullscreen/);
    await bayPanel(page).waitFor();
  });
}

// Inline bookings.
for (const width of [340, 760]) {
  await scenario('inline bookings: focus toggles, release keep, expand', width, 'inline', { intent: 'bookings' }, async page => {
    const history = page.getByRole('button', { name: /^History/ });
    await history.click();
    assert.equal(await history.getAttribute('aria-pressed'), 'true', 'History toggle must engage');
    const upcoming = page.getByRole('button', { name: /^Upcoming/ });
    await upcoming.click();
    assert.equal(await upcoming.getAttribute('aria-pressed'), 'true', 'Upcoming toggle must engage');
    await page.getByRole('button', { name: /^Release bay/ }).first().click();
    const group = page.getByRole('group', { name: 'Confirm release' });
    await group.waitFor();
    await group.getByRole('button', { name: 'Keep it' }).click();
    assert.equal(await group.count(), 0, 'Keep must close the release confirm');
    await page.getByRole('button', { name: 'Open full workspace' }).click();
    await page.waitForURL(/mode=fullscreen/);
  });
}

// Fullscreen workspace.
for (const width of [760, 1440]) {
  await scenario('fullscreen: tabs', width, 'fullscreen', {}, async page => {
    await page.getByRole('tab', { name: 'My bookings' }).click();
    await page.getByRole('region', { name: 'Next booking' }).waitFor();
    await page.getByRole('tab', { name: 'Insights' }).click();
    await page.getByRole('region', { name: 'Parking insight' }).waitFor();
    await page.getByRole('tab', { name: 'Availability' }).click();
    await page.getByRole('tab', { name: 'Availability', selected: true }).waitFor();
  });
  await scenario('fullscreen: office select', width, 'fullscreen', {}, async page => {
    const office = page.getByLabel('Office', { exact: true });
    const values = await office.locator('option').evaluateAll(list => list.map(item => item.value));
    assert.ok(values.length >= 2, 'need two offices');
    const before = await page.locator('button[data-bay-id]').first().getAttribute('data-bay-id');
    const current = await office.inputValue();
    await office.selectOption(values.find(value => value !== current));
    assert.notEqual(await office.inputValue(), current, 'office select must change');
    await page.waitForFunction(id => document.querySelector('button[data-bay-id]')?.getAttribute('data-bay-id') !== id, before);
  });
  await scenario('fullscreen: filters and view', width, 'fullscreen', {}, async page => {
    const count = () => page.locator('button[data-bay-id]').count();
    const all = await count();
    const ev = page.getByRole('button', { name: 'EV', exact: true });
    await ev.click();
    assert.equal(await ev.getAttribute('aria-pressed'), 'true');
    const evOnly = await count();
    assert.ok(evOnly > 0 && evOnly < all, `EV filter must narrow the plan (${evOnly}/${all})`);
    await ev.click();
    assert.equal(await count(), all, 'EV filter must clear');
    const accessible = page.getByRole('button', { name: 'Accessible', exact: true });
    await accessible.click();
    assert.equal(await accessible.getAttribute('aria-pressed'), 'true');
    assert.ok(await count() < all, 'Accessible filter must narrow the plan');
    await accessible.click();
    const covered = page.getByRole('button', { name: 'Covered', exact: true });
    await covered.click();
    assert.equal(await covered.getAttribute('aria-pressed'), 'true');
    assert.ok(await count() < all, 'Covered filter must narrow the plan');
    await covered.click();
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.getByRole('table').waitFor();
    await page.getByRole('button', { name: 'Plan', exact: true }).click();
    await page.locator('button[data-bay-id]').first().waitFor();
    assert.equal(await page.getByRole('table').count(), 0, 'Plan view must replace the table');
  });
  await scenario('fullscreen: date strip', width, 'fullscreen', {}, async page => {
    const strip = page.getByRole('group', { name: 'Choose a date' });
    const days = strip.locator('button[aria-pressed]');
    const target = strip.locator('button[aria-pressed="false"]:not([disabled])').first();
    const label = await target.getAttribute('aria-label');
    await target.click();
    assert.equal(await strip.locator(`button[aria-label="${label}"]`).getAttribute('aria-pressed'), 'true', 'picked day must be selected');
    const first = await days.first().getAttribute('aria-label');
    const next = strip.getByRole('button', { name: 'Next week' });
    await next.click();
    assert.notEqual(await days.first().getAttribute('aria-label'), first, 'Next week must move the strip');
    await strip.getByRole('button', { name: 'Previous week' }).click();
    assert.equal(await days.first().getAttribute('aria-label'), first, 'Previous week must return');
  });
  await scenario('fullscreen: bay tile, detail panel, Book this bay, ticket', width, 'fullscreen', {}, async page => {
    await freeBay(page).click();
    const detail = page.getByRole('complementary', { name: /^Details for bay/ });
    await detail.waitFor();
    await detail.getByRole('button', { name: 'Close bay details' }).click();
    if (width < 1100) assert.equal(await detail.count(), 0, 'Close must hide the details');
    await freeBay(page).click();
    await page.getByRole('button', { name: 'Book this bay' }).click();
    await bayPanel(page).waitFor();
    const ticket = page.getByRole('button', { name: /^View your bay/ });
    assert.ok(await ticket.count() > 0, 'ticket affordance missing');
  });
  await scenario('fullscreen: hero ticket selects the bay', width, 'fullscreen', {}, async page => {
    const ticket = page.getByRole('button', { name: /^View your bay/ });
    const code = (await ticket.first().getAttribute('aria-label')).match(/View your bay (\S+?),/)[1];
    await ticket.first().click();
    await page.getByRole('complementary', { name: `Details for bay ${code}` }).waitFor();
  });
  await scenario('fullscreen: booking panel, selects, review, edit, confirm, receipt actions', width, 'fullscreen', reserve, async page => {
    await freeBay(page, '[aria-label*="EV charging"]').click();
    const date = bayPanel(page).getByLabel('Date');
    const options = await date.locator('option').evaluateAll(list => list.map(item => item.value));
    const original = await date.inputValue();
    await date.selectOption(options.find(value => value !== original));
    assert.notEqual(await date.inputValue(), original, 'date select must change');
    await date.selectOption(original);
    assert.equal(await date.inputValue(), original, 'date select must change back');
    await bayPanel(page).waitFor();
    const end = bayPanel(page).getByLabel('End');
    const ends = await end.locator('option').evaluateAll(list => list.map(item => item.value));
    const endOriginal = await end.inputValue();
    await end.selectOption(ends.find(value => value !== endOriginal));
    assert.notEqual(await end.inputValue(), endOriginal, 'end select must change');
    await end.selectOption(endOriginal);
    const start = bayPanel(page).getByLabel('Start');
    const starts = await start.locator('option').evaluateAll(list => list.map(item => item.value));
    const startOriginal = await start.inputValue();
    await start.selectOption(starts.find(value => value !== startOriginal));
    assert.notEqual(await start.inputValue(), startOriginal, 'start select must change');
    await start.selectOption(startOriginal);
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
    await page.getByRole('button', { name: 'Edit' }).click();
    await bayPanel(page).waitFor();
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByLabel('Vehicle registration').fill('PW12 DEM');
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    const receipt = page.getByRole('complementary', { name: 'Booking receipt' });
    await receipt.waitFor();
    await receipt.getByRole('button', { name: 'Suggest a reminder' }).click();
    await receipt.getByRole('button', { name: 'Reminder suggestion sent' }).waitFor();
    assert.equal((await followUps(page)).length, 1);
    await receipt.getByRole('button', { name: 'Book another' }).click();
    await bayPanel(page).waitFor();
  });
  await scenario('fullscreen: conflict alternative', width, 'fullscreen', { ...reserve, endTime: '17:00' }, async page => {
    await page.locator('button[data-bay-id][aria-label*="partly free"]').first().click();
    await page.getByRole('button', { name: 'Review booking' }).click();
    const list = page.getByRole('list', { name: 'Alternatives' });
    await list.waitFor();
    await list.getByRole('button').first().click();
    await bayPanel(page).waitFor();
  });
  await scenario('fullscreen: receipt View my bookings and booking-mode bay tile', width, 'fullscreen', reserve, async page => {
    await freeBay(page, '[aria-label*="EV charging"]').click();
    const chosen = await bayPanel(page).locator('span').filter({ hasText: /^[A-Z]-[A-Z]\d+$/ }).first().textContent();
    await freeBay(page, '[aria-label*="EV charging"]:not([aria-pressed="true"])').click();
    assert.notEqual(await bayPanel(page).locator('span').filter({ hasText: /^[A-Z]-[A-Z]\d+$/ }).first().textContent(), chosen, 'tapping another bay must change the choice');
    await page.getByRole('button', { name: 'Review booking' }).click();
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await page.getByRole('button', { name: 'View my bookings' }).click();
    await page.getByRole('tab', { name: 'My bookings', selected: true }).waitFor();
  });
  await scenario('fullscreen: insights toggles and Check day', width, 'fullscreen', {}, async page => {
    await page.getByRole('tab', { name: 'Insights' }).click();
    const table = page.getByRole('button', { name: 'Table', exact: true });
    await table.click();
    assert.equal(await table.getAttribute('aria-pressed'), 'true');
    await page.getByRole('table').waitFor();
    const chart = page.getByRole('button', { name: 'Chart', exact: true });
    await chart.click();
    assert.equal(await chart.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: /^Check / }).first().click();
    await page.getByRole('tab', { name: 'Availability', selected: true }).waitFor();
  });
  await scenario('fullscreen: bookings focus, release keep, reset keep and reset', width, 'fullscreen', { intent: 'bookings' }, async page => {
    const history = page.getByRole('button', { name: /^History/ });
    await page.getByRole('region', { name: 'Next booking' }).waitFor();
    const seededRefs = await page.getByText(/PW-\d{6}-\d{4}/).count();
    await history.click();
    assert.equal(await history.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: /^Upcoming/ }).click();
    await page.getByRole('button', { name: /^Release bay/ }).first().click();
    const group = page.getByRole('group', { name: 'Confirm release' });
    await group.getByRole('button', { name: 'Keep it' }).click();
    assert.equal(await group.count(), 0, 'Keep must close the release confirm');
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    const reset = page.getByRole('group', { name: 'Confirm reset' });
    await reset.getByRole('button', { name: 'Keep' }).click();
    assert.equal(await reset.count(), 0, 'Keep must close the reset confirm');
    await page.getByRole('button', { name: /^Release bay/ }).first().click();
    await page.getByRole('group', { name: 'Confirm release' }).getByRole('button', { name: /Release bay/ }).click();
    await page.getByText(/PW-\d{6}-\d{4}/).first().waitFor();
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    await page.getByRole('group', { name: 'Confirm reset' }).getByRole('button', { name: 'Reset' }).click();
    await page.getByRole('region', { name: 'Next booking' }).waitFor();
    assert.equal(await page.getByText(/PW-\d{6}-\d{4}/).count(), seededRefs, 'Reset must clear the release receipt');
  });
  await scenario('fullscreen compare strip switches the office', width, 'fullscreen', { focus: 'compare', date: '2026-12-18', location: '' }, async page => {
    const cards = page.locator('button[aria-pressed]').filter({ hasText: /of \d+ free/ });
    assert.ok(await cards.count() >= 2, 'comparison cards missing');
    const unselected = page.locator('button[aria-pressed="false"]').filter({ hasText: /of \d+ free/ }).first();
    const label = await unselected.getAttribute('aria-label');
    await unselected.click();
    assert.equal(await page.locator(`button[aria-label="${label}"]`).getAttribute('aria-pressed'), 'true', 'picked office must be marked');
  });
}

// Model context: what Copilot can read about the visible state, published through the stubbed bridge.
const contexts = page => page.evaluate(() => window.__modelContexts.slice());
const lastContext = async page => (await contexts(page)).slice(-1)[0] ?? '';

await scenario('model context: availability load, date, filter, selection, tab', 1440, 'fullscreen', {}, async page => {
  await page.waitForFunction(() => window.__modelContexts.length > 0);
  const first = await lastContext(page);
  assert.match(first, /^ParkWise shows London parking for Tuesday 15 December 2026, \d\d:\d\d-\d\d:\d\d\. \d+ bays? (is|are) free for the whole window and \d+ (is|are) partly free\. \d+ of \d+ EV bays are free; \d+ of \d+ accessible bays are free\. The user already has bay L-C03 booked 08:30-12:30\. Demo data\.$/);
  const strip = page.getByRole('group', { name: 'Choose a date' });
  await strip.locator('button[aria-pressed="false"]:not([disabled])').first().click();
  await page.waitForFunction(text => window.__modelContexts.slice(-1)[0] !== text, first);
  const afterDate = await lastContext(page);
  assert.doesNotMatch(afterDate, /Tuesday 15 December 2026/, 'context must follow the new date');
  await page.getByRole('button', { name: 'EV', exact: true }).click();
  await page.waitForFunction(() => window.__modelContexts.slice(-1)[0].includes('Filters applied: EV'));
  await freeBay(page).click();
  await page.waitForFunction(() => /The user selected bay /.test(window.__modelContexts.slice(-1)[0]));
  await page.getByRole('tab', { name: 'My bookings' }).click();
  await page.waitForFunction(() => window.__modelContexts.slice(-1)[0].startsWith("ParkWise shows the user's own parking bookings"));
  await page.getByRole('tab', { name: 'Insights' }).click();
  await page.waitForFunction(() => window.__modelContexts.slice(-1)[0].startsWith('ParkWise shows the Insights tab'));
  const all = (await contexts(page)).join('\n');
  assert.doesNotMatch(all, /PW12 DEM|Megan|Colleague/, 'context must stay free of plates and names');
});

await scenario('model context: office change updates the location', 1440, 'fullscreen', {}, async page => {
  await page.waitForFunction(() => window.__modelContexts.length > 0);
  const office = page.getByLabel('Office', { exact: true });
  const values = await office.locator('option').evaluateAll(list => list.map(item => item.value));
  await office.selectOption(values.find(value => value !== 'london') ?? values[1]);
  await page.waitForFunction(() => !window.__modelContexts.slice(-1)[0].includes('London parking'));
});

await scenario('model context: reserve select, review, receipt', 760, 'inline', reserve, async page => {
  await page.waitForFunction(() => window.__modelContexts.length > 0);
  assert.match(await lastContext(page), /the user is choosing a bay, none selected yet\. This is a draft and nothing is booked\. Demo data\.$/);
  await inlinePick(page);
  await page.waitForFunction(() => /the user selected bay [\w-]+ \(EV\) and has not reviewed it yet/.test(window.__modelContexts.slice(-1)[0]));
  await page.getByRole('button', { name: 'Review booking' }).click();
  await page.waitForFunction(() => /the user is reviewing bay [\w-]+ \(EV\)\. This is a draft and nothing is booked until the user confirms/.test(window.__modelContexts.slice(-1)[0]));
  assert.doesNotMatch(await lastContext(page), /Booking confirmed/, 'review must not claim a booking');
  await page.getByLabel('Vehicle reg').fill('ZZ99 ZZZ');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await page.waitForFunction(() => /^Booking confirmed: bay [\w-]+ \(EV\) at London/.test(window.__modelContexts.slice(-1)[0]));
  assert.doesNotMatch((await contexts(page)).join('\n'), /ZZ99 ZZZ/, 'the plate must never reach the model');
});

await scenario('model context: reserve cancel', 760, 'inline', reserve, async page => {
  await inlinePick(page);
  await bayPanel(page).getByRole('button', { name: 'Cancel' }).click();
  await page.waitForFunction(() => /^The user cancelled the parking booking for London/.test(window.__modelContexts.slice(-1)[0]));
  assert.match(await lastContext(page), /Nothing was booked\. Demo data\.$/);
});

await scenario('model context: bookings', 760, 'inline', { intent: 'bookings' }, async page => {
  await page.waitForFunction(() => window.__modelContexts.length > 0);
  assert.match(await lastContext(page), /^ParkWise shows the user's own parking bookings: \d+ upcoming bookings? and \d+ past bookings?.*The next is bay /);
});

await scenario('model context: a failing bridge never breaks the UI or shows success', 1440, 'fullscreen', { ...reserve, ctxFail: '1' }, async page => {
  await page.waitForFunction(() => window.__modelContexts.length > 0);
  await freeBay(page, '[aria-label*="EV charging"]').click();
  await bayPanel(page).waitFor();
  await page.getByRole('button', { name: 'Review booking' }).click();
  await page.getByRole('complementary', { name: 'Review booking' }).waitFor();
  assert.equal(await page.getByText(/Booking confirmed/).count(), 0, 'no success text before the user confirms');
});

await browser.close();
server.close();
fs.writeFileSync(path.join(out, 'control-audit.json'), JSON.stringify({ clock: CLOCK.toISOString(), scenarios: exercised.length, exercised }, null, 2));
console.log(`Control audit passed: ${exercised.length} scenarios, every control activated with its state change asserted.`);
