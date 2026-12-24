import fs from 'node:fs';
import path from 'node:path';
import { evidence, openState, root, startHarness } from './lib-harness.mjs';

/**
 * Control audit for the shipped slice. It drives the real components against the real mock domain service and
 * fails when a control does nothing observable, a flow skips review/confirm/receipt, focus is invisible,
 * axe finds a serious violation, or motion ignores prefers-reduced-motion.
 */
const AXE = fs.readFileSync(path.join(root, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const CONTROLS = 'button:visible:not([disabled]), [role="tab"]:visible, input:visible:not([disabled]), select:visible:not([disabled])';
const failures = [];
const notes = [];
const fail = (message) => failures.push(message);

const WF = '[data-testid="write-flow"]';
const cardOf = (page, title) => page.locator('[data-testid="opportunity-card"][aria-label="' + title + '"]');
const btn = (scope, name) => scope.locator('button').filter({ hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') });
const step = (page, name) => page.locator(WF + '[data-step="' + name + '"]').waitFor({ timeout: 8000 });
const raf = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const openReview = (title, label = 'Review sign-up') => async (page) => {
  await btn(cardOf(page, title), label).click();
  await step(page, 'review');
};
const thenConfirm = (first) => async (page) => {
  await first(page);
  await page.locator('[data-testid="confirm-write"]').click();
  await step(page, 'receipt');
};
const showMore = async (page) => page.locator('[data-testid="show-more"]').click();
const openMyTab = async (page) => {
  await page.getByRole('tab', { name: 'My volunteering' }).click();
  await raf(page);
};
async function fillLog(page, subject, date, hours, type) {
  const draft = page.locator('[data-testid="log-draft"]');
  await draft.locator('select[data-testid="log-subject"]').selectOption(subject);
  await draft.locator('input[data-testid="log-date"]').fill(date);
  await draft.locator('input[data-testid="log-hours"]').fill(String(hours));
  await draft.locator('input[data-testid="' + type + '"]').check({ force: true });
  await raf(page);
}
const logReview = () => async (page) => {
  await fillLog(page, 'charity:CH-02', '2026-03-09', 2, 'time-personal');
  await btn(page, 'Review hours').click();
  await page.locator('[data-testid="log-review"]').waitFor({ timeout: 8000 });
};
const logReceipt = async (page) => {
  await logReview()(page);
  await page.locator('[data-testid="confirm-hours"]').click();
  await page.locator('[data-testid="receipt"]').waitFor({ timeout: 8000 });
};
const fullscreenHours = { tool: 'log', mode: 'fullscreen', width: 1440 };

/**
 * Workflow-state surfaces: each is reached by clicking, then EVERY visible enabled control in the scoped region is
 * activated (fresh page each time) and must change the page. `assert(label)` names the state each control must reach.
 */
const WORKFLOW_SURFACES = [
  { id: 'signup-review-inline', tool: 'find', mode: 'inline', width: 340, scope: WF, prepare: openReview('Community garden day'), assert: (l) => (/confirm-write/.test(l) ? /Receipt GT-\d{8}-\d{4}/ : /back|Back/.test(l) ? /no changes made/i : undefined) },
  { id: 'signup-review-fullscreen', tool: 'find', mode: 'fullscreen', width: 1440, scope: WF, prepare: async (page) => { await btn(cardOf(page, 'Community garden day'), 'View details').click(); await btn(page.locator('[data-testid="detail-dialog"]'), 'Review sign-up').click(); await step(page, 'review'); }, assert: (l) => (/confirm-write/.test(l) ? /Receipt GT-\d{8}-\d{4}/ : /Back/.test(l) ? /no changes made/i : undefined) },
  { id: 'signup-receipt-inline', tool: 'find', mode: 'inline', width: 760, scope: WF, prepare: thenConfirm(openReview('Community garden day')), assert: (l) => (/Done/.test(l) ? /Cancel sign-up/ : undefined) },
  { id: 'signup-receipt-fullscreen', tool: 'find', mode: 'fullscreen', width: 1440, scope: WF, prepare: thenConfirm(async (page) => { await btn(cardOf(page, 'Community garden day'), 'View details').click(); await btn(page.locator('[data-testid="detail-dialog"]'), 'Review sign-up').click(); await step(page, 'review'); }), assert: (l) => (/Done/.test(l) ? /View details/ : undefined) },
  { id: 'overlap-hard-block', tool: 'find', mode: 'inline', width: 340, scope: WF, prepare: async (page) => { await btn(cardOf(page, 'Riverside litter pick'), 'Review sign-up').click(); await step(page, 'blocked'); }, assert: () => /Review sign-up/ },
  { id: 'overlap-virtual-warning', tool: 'find', mode: 'inline', width: 340, scope: WF, prepare: async (page) => { await showMore(page); await openReview('Digital-skills coaching (online)')(page); }, assert: (l) => (/checkbox/.test(l) || /I understand/.test(l) ? /Confirm sign-up/ : /Back/.test(l) ? /no changes made/i : undefined) },
  { id: 'waitlist-review-inline', tool: 'find', mode: 'inline', width: 760, args: { focus: 'waitlistOpen' }, scope: WF, prepare: openReview('Weekend meal-pack', 'Join waitlist'), assert: (l) => (/confirm-write/.test(l) ? /Waitlist position \d+ of \d+/ : /Back/.test(l) ? /no changes made/i : undefined) },
  { id: 'waitlist-receipt-inline', tool: 'find', mode: 'inline', width: 760, args: { focus: 'waitlistOpen' }, scope: WF, prepare: thenConfirm(openReview('Weekend meal-pack', 'Join waitlist')), assert: () => /Leave waitlist|waitlist/i },
  { id: 'cancel-review-late-inline', tool: 'show', mode: 'inline', width: 340, scope: WF, prepare: async (page) => { await btn(page.locator('[data-testid="next-commitment"]'), 'Cancel sign-up').click(); await step(page, 'review'); }, assert: (l) => (/confirm-write/.test(l) ? /late cancellation/i : /Keep my sign-up/.test(l) ? /unchanged/i : undefined) },
  { id: 'cancel-review-normal-fullscreen', tool: 'show', mode: 'fullscreen', width: 1440, scope: WF, prepare: async (page) => { await openMyTab(page); await btn(page.locator('[data-testid="upcoming-row"]', { hasText: 'Shoreline clean-up' }), 'Cancel sign-up').click(); await step(page, 'review'); }, assert: (l) => (/confirm-write/.test(l) ? /released/i : /Keep my sign-up/.test(l) ? /unchanged/i : undefined) },
  { id: 'cancel-receipt-inline', tool: 'show', mode: 'inline', width: 340, scope: WF, prepare: thenConfirm(async (page) => { await btn(page.locator('[data-testid="next-commitment"]'), 'Cancel sign-up').click(); await step(page, 'review'); }), assert: (l) => (/Done/.test(l) ? /Next:/ : undefined) },
  { id: 'leave-waitlist-review-inline', tool: 'show', mode: 'inline', width: 340, scope: WF, prepare: async (page) => { await btn(page.locator('[data-testid="waitlist-row"]'), 'Leave waitlist').click(); await step(page, 'review'); }, assert: (l) => (/confirm-write/.test(l) ? /left the waitlist|Removed from the waitlist/i : /Back/.test(l) ? /no changes made|unchanged/i : undefined) },
  { id: 'leave-waitlist-receipt-fullscreen', tool: 'show', mode: 'fullscreen', width: 1440, scope: WF, prepare: thenConfirm(async (page) => { await openMyTab(page); await btn(page.locator('[data-testid="waitlist-row"]'), 'Leave waitlist').click(); await step(page, 'review'); }), assert: () => /Reset demo/ },
  { id: 'organiser-acknowledge-inline', tool: 'show', mode: 'inline', width: 760, scope: '[data-testid="user-notice"]', assert: () => /Receipt GT-\d{8}-\d{4}/ },
  { id: 'capacity-lost', tool: 'find', mode: 'inline', width: 340, args: { cause: 'food' }, extra: { fake: '1' }, scope: WF, prepare: async (page) => { await openReview('Evening food-bank sorting')(page); await page.evaluate(() => window.__GT__.fake.fillOpportunity('OPP-02', 3)); await page.locator('[data-testid="confirm-write"]').click(); await btn(page, 'Check again').waitFor({ timeout: 8000 }); }, assert: (l) => (/Check again/.test(l) ? /full/i : undefined) },
  { id: 'service-failure-retry', tool: 'find', mode: 'inline', width: 340, extra: { fake: '1' }, scope: WF, prepare: async (page) => { await openReview('Community garden day')(page); await page.evaluate(() => window.__GT__.fake.failNext('confirmSignUp', 'beforeApply')); await page.locator('[data-testid="confirm-write"]').click(); await step(page, 'failed'); }, assert: (l) => (/Try again/.test(l) ? /Receipt GT-|Review your sign-up/ : undefined) },
  { id: 'duplicate-blocked', tool: 'find', mode: 'inline', width: 340, extra: { fake: '1' }, scope: WF, prepare: async (page) => { await openReview('Community garden day')(page); await page.evaluate(() => window.__GT__.fake.confirmSignUp({ opportunityId: 'OPP-09', idempotencyKey: 'elsewhere-1' })); await page.locator('[data-testid="confirm-write"]').click(); await page.locator(WF + ':not([data-step="review"]):not([data-step="submitting"])').waitFor({ timeout: 8000 }); }, assert: () => /Review sign-up|Cancel sign-up/ },
  { id: 'show-current-year', tool: 'show', mode: 'inline', width: 340, args: { year: 2024 }, scope: '[data-testid="show-current-year"]', assert: () => /2026/ , bare: true },
  { id: 'log-draft-issues-inline', tool: 'log', mode: 'inline', width: 760, scope: '[data-testid="log-draft"]', prepare: async (page) => { await fillLog(page, 'charity:CH-05', '2026-02-18', 2, 'time-personal'); } },
  { id: 'log-resubmit-correcting-inline', idempotent: /resubmit-draft/, tool: 'log', mode: 'inline', width: 340, scope: '[data-testid="log-draft"]', prepare: async (page) => { await page.locator('[data-testid="fixable-row"] [data-testid="resubmit-draft"]').click(); await page.locator('[data-testid="correcting-note"]').waitFor({ timeout: 8000 }); } },
  { id: 'log-review-inline', tool: 'log', mode: 'inline', width: 760, scope: '[data-testid="log-draft"][data-stage="review"]', prepare: logReview(), assert: (l) => (/confirm-hours/.test(l) ? /Not counted in your impact until a coordinator reviews it/ : /Back to edit/.test(l) ? /Review hours/ : undefined) },
  { id: 'log-review-fullscreen', ...fullscreenHours, scope: '[data-testid="log-draft"][data-stage="review"]', prepare: logReview(), assert: (l) => (/confirm-hours/.test(l) ? /Not counted in your impact until a coordinator reviews it/ : /Back to edit/.test(l) ? /Review hours/ : undefined) },
  { id: 'log-receipt-inline', tool: 'log', mode: 'inline', width: 760, scope: '[data-testid="log-draft"][data-stage="receipt"]', prepare: logReceipt, assert: () => /Review hours/ },
  { id: 'log-receipt-fullscreen', ...fullscreenHours, scope: '[data-testid="log-draft"][data-stage="receipt"]', prepare: logReceipt, assert: () => /Review hours/ },
  { id: 'log-submit-failure-retry', tool: 'log', mode: 'inline', width: 760, extra: { fake: '1' }, scope: '[data-testid="log-draft"]', prepare: async (page) => { await logReview()(page); await page.evaluate(() => window.__GT__.fake.failNext('submitHours', 'beforeApply')); await page.locator('[data-testid="confirm-hours"]').click(); await page.locator('[data-testid="log-failure"]').waitFor({ timeout: 8000 }); } },
  { id: 'reset-demo-after-write', tool: 'show', mode: 'inline', width: 340, scope: '[data-testid="demo-banner"]', prepare: async (page) => { await thenConfirm(async (p) => { await btn(p.locator('[data-testid="next-commitment"]'), 'Cancel sign-up').click(); await step(p, 'review'); })(page); await btn(page, 'Done').click(); }, assert: () => /Homework mentoring/ }
];

const SURFACES = [
  { id: 'inline-discovery', tool: 'find', mode: 'inline', width: 340 },
  { id: 'inline-discovery-filters-collapsed', tool: 'find', mode: 'inline', width: 760, prepare: (page) => page.locator('[data-testid="toggle-filters"]').click() },
  { id: 'inline-impact', tool: 'show', mode: 'inline', width: 340 },
  { id: 'inline-log', tool: 'log', mode: 'inline', width: 760 },
  { id: 'fullscreen-discover', tool: 'find', mode: 'fullscreen', width: 1440 },
  { id: 'fullscreen-hours-impact', tool: 'show', args: { focus: 'hours' }, mode: 'fullscreen', width: 1440 },
  { id: 'fullscreen-log', tool: 'log', mode: 'fullscreen', width: 1440 }
];

const snapshot = (page) =>
  page.evaluate(() =>
    JSON.stringify([
      document.body.innerText,
      Array.prototype.map
        .call(document.querySelectorAll('[aria-pressed],[aria-expanded],[aria-selected],[aria-checked],[aria-current],input,select'), (e) =>
          [e.getAttribute('data-testid'), e.getAttribute('aria-label') || e.textContent.trim(), e.getAttribute('aria-pressed'), e.getAttribute('aria-expanded'), e.getAttribute('aria-selected'), e.getAttribute('aria-current'), e.checked, e.value].join(':')
        )
        .join('|')
    ])
  );

const describeControl = (locator) =>
  locator.evaluate((el) => (el.getAttribute('data-testid') || '') + '|' + (el.getAttribute('aria-label') || el.textContent || el.getAttribute('type') || el.tagName).trim().slice(0, 50));

/** A control that already shows the state it would set (selected tab, pressed default chip) is allowed to leave the page unchanged. */
const alreadyActive = (locator) =>
  locator.evaluate((el) => el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-current') === 'true' || (el.type === 'radio' && el.checked));

async function activate(page, control) {
  const tag = await control.evaluate((el) => el.tagName.toLowerCase());
  const type = await control.evaluate((el) => el.getAttribute('type') || '');
  if (tag === 'select') {
    const options = await control.evaluate((el) => Array.prototype.filter.call(el.options, (o) => !o.disabled).map((o) => o.value));
    const current = await control.evaluate((el) => el.value);
    const next = options.find((o) => o !== current);
    await control.selectOption(next === undefined ? current : next);
  } else if (tag === 'input' && type === 'date') {
    await control.fill('2026-04-15');
  } else if (tag === 'input' && (type === 'text' || type === 'number' || type === 'search' || type === '')) {
    await control.fill('3');
  } else {
    await control.click();
  }
  await page.waitForTimeout(250);
}

const selectorFor = (surface) => {
  if (!surface.scope) return CONTROLS;
  if (surface.bare) return surface.scope + ':visible';
  return CONTROLS.split(', ').map((part) => surface.scope + ' ' + part).join(', ');
};

async function auditEveryControl(harness, surfaces = SURFACES, label = 'surface') {
  let total = 0;
  let skipped = 0;
  for (const surface of surfaces) {
    const selector = selectorFor(surface);
    const probe = await openState(harness, { ...surface, height: 1000 });
    if (surface.prepare) await surface.prepare(probe.page);
    const count = await probe.page.locator(selector).count();
    if (surface.scope && count === 0) fail(surface.id + ': the scoped state exposes no controls (state was not reached)');
    const labels = [];
    for (let i = 0; i < count; i++) labels.push(await describeControl(probe.page.locator(selector).nth(i)));
    await probe.page.close();
    for (let i = 0; i < count; i++) {
      const { page, errors } = await openState(harness, { ...surface, height: 1000 });
      if (surface.prepare) await surface.prepare(page);
      const control = page.locator(selector).nth(i);
      const label = await describeControl(control);
      if (label !== labels[i]) {
        fail(surface.id + ': control order is unstable (' + labels[i] + ' vs ' + label + ')');
      } else {
        const before = await snapshot(page);
        const skip = (await alreadyActive(control)) || (surface.idempotent !== undefined && surface.idempotent.test(label));
        try {
          await activate(page, control);
          const after = await snapshot(page);
          if (before === after && !skip) fail(surface.id + ': control "' + label + '" produced no observable change (silent no-op)');
          if (skip) skipped++;
          const expected = surface.assert ? surface.assert(label) : undefined;
          if (expected) {
            const body = await page.evaluate(() => document.body.innerText + ' ' + Array.prototype.map.call(document.querySelectorAll('[data-testid="status-region"]'), (e) => e.textContent).join(' '));
            if (!expected.test(body)) fail(surface.id + ': control "' + label + '" did not reach the expected state ' + expected);
          }
        } catch (error) {
          fail(surface.id + ': control "' + label + '" could not be activated: ' + String(error.message).split('\n')[0]);
        }
        if (errors.length) fail(surface.id + ': runtime errors after "' + label + '": ' + errors.join(' | '));
      }
      total++;
      await page.close();
    }
    notes.push(surface.id + ': ' + count + ' controls activated');
  }
  notes.push('Controls activated in total (' + label + 's): ' + total + ' (' + skipped + ' already showed their selected state and were allowed to stay unchanged)');
}

const status = (page) => page.locator('[data-testid="status-region"]').innerText();

async function expectText(page, selector, pattern, what) {
  try {
    await page.waitForFunction(
      ([sel, source, flags]) => new RegExp(source, flags).test((document.querySelector(sel) || {}).textContent || ''),
      [selector, pattern.source, pattern.flags],
      { timeout: 5000 }
    );
  } catch {
    const actual = await page.locator(selector).first().innerText().catch(() => '(missing)');
    fail(what + ': expected ' + selector + ' to match ' + pattern + ' but got "' + actual.slice(0, 160) + '"');
  }
}

async function flowSteps(harness) {
  // Inline sign-up: review -> explicit confirm -> receipt -> done.
  {
    const { page, errors } = await openState(harness, { tool: 'find', mode: 'inline', width: 340 });
    const card = page.locator('[data-testid="opportunity-card"][aria-label="Community garden day"]');
    await card.getByRole('button', { name: 'Review sign-up' }).click();
    await expectText(page, '[data-testid="write-flow"]', /Nothing is saved until you confirm/, 'inline sign-up review');
    if ((await page.locator('[data-testid="receipt"]').count()) !== 0) fail('inline sign-up: a receipt appeared before confirmation');
    if (/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/.test(await page.locator('[data-testid="write-flow"]').innerText())) fail('inline sign-up review: the weekday is repeated in the When row');
    await page.locator('[data-testid="confirm-write"]').click();
    await expectText(page, '[data-testid="receipt"]', /Receipt GT-\d{8}-\d{4}/, 'inline sign-up receipt');
    if (!/Sign-up confirmed\. Receipt GT-/.test(await status(page))) fail('inline sign-up: status region did not announce the receipt');
    await page.getByRole('button', { name: 'Done' }).click();
    if (errors.length) fail('inline sign-up: runtime errors ' + errors.join(' | '));
    notes.push('Inline sign-up flow: review, confirm, receipt, done verified at 340px');
    await page.close();
  }
  // Virtual overlap: Confirm stays disabled with a visible reason until the warning is acknowledged.
  {
    const { page } = await openState(harness, { tool: 'find', mode: 'inline', width: 340 });
    await showMore(page);
    await openReview('Digital-skills coaching (online)')(page);
    if (!(await page.locator('[data-testid="confirm-write"]').isDisabled())) fail('virtual overlap: Confirm is enabled before the warning is acknowledged');
    await expectText(page, '[data-testid="confirm-disabled-reason"]', /Tick the box/, 'virtual overlap disabled-reason');
    await page.locator(WF + ' input[type="checkbox"]').check({ force: true });
    if (await page.locator('[data-testid="confirm-write"]').isDisabled()) fail('virtual overlap: Confirm stayed disabled after acknowledging');
    await page.locator('[data-testid="confirm-write"]').click();
    await expectText(page, '[data-testid="receipt"]', /Receipt GT-/, 'virtual overlap receipt after acknowledgement');
    await page.close();
  }
  // Back must give visible feedback.
  {
    const { page } = await openState(harness, { tool: 'find', mode: 'inline', width: 340 });
    await page.locator('[data-testid="opportunity-card"][aria-label="Community garden day"]').getByRole('button', { name: 'Review sign-up' }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await expectText(page, '[data-testid="status-region"]', /no changes made/i, 'inline Back feedback');
    await page.close();
  }
  // Waitlist join then leave from My volunteering.
  {
    const { page } = await openState(harness, { tool: 'find', mode: 'inline', width: 760, args: { focus: 'waitlistOpen' } });
    await page.locator('[data-testid="opportunity-card"][aria-label="Weekend meal-pack"]').getByRole('button', { name: 'Join waitlist' }).click();
    await expectText(page, '[data-testid="write-flow"]', /You would be \d+ of \d+/, 'waitlist review shows an honest position');
    await page.locator('[data-testid="confirm-write"]').click();
    await expectText(page, '[data-testid="status-region"]', /Added to the waitlist\. Receipt GT-/, 'waitlist receipt');
    await page.close();
  }
  // Late cancellation and Reset demo.
  {
    const { page } = await openState(harness, { tool: 'show', mode: 'inline', width: 340 });
    await expectText(page, '[data-testid="next-commitment"]', /late cancellation/i, 'late-cancellation note before review');
    await page.locator('[data-testid="next-commitment"]').getByRole('button', { name: 'Cancel sign-up' }).click();
    await expectText(page, '[data-testid="write-flow"]', /Late cancellation/, 'late-cancellation review warning');
    await page.locator('[data-testid="confirm-write"]').click();
    await expectText(page, '[data-testid="status-region"]', /Sign-up cancelled\. Receipt GT-/, 'cancel receipt');
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Reset demo' }).click();
    await expectText(page, '[data-testid="next-commitment"]', /Homework mentoring/, 'Reset demo restores the seeded commitment');
    await page.close();
  }
  // Keyboard-only sign-up from the fullscreen detail panel.
  {
    const { page } = await openState(harness, { tool: 'find', mode: 'fullscreen', width: 1440 });
    const trigger = page.locator('[data-testid="opportunity-card"][aria-label="Community garden day"]').getByRole('button', { name: 'View details' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expectText(page, '[data-testid="detail-dialog"]', /Community garden day/, 'keyboard selection opens the detail dialog');
    if (await page.locator('[data-testid="detail-dialog"]').getAttribute('aria-modal') !== 'true') fail('details: dialog is not modal');
    await page.keyboard.press('Escape');
    try { await page.locator('[data-testid="detail-dialog"]').waitFor({ state: 'hidden', timeout: 5000 }); }
    catch { fail('details: Escape did not close the dialog'); }
    if (!(await trigger.evaluate((el) => document.activeElement === el))) fail('details: focus did not return to the triggering control');
    await page.keyboard.press('Enter');
    await page.locator('[data-testid="detail-dialog"]').getByRole('button', { name: 'Review sign-up' }).focus();
    await page.keyboard.press('Enter');
    await expectText(page, '[data-testid="write-flow"]', /Nothing is saved until you confirm/, 'keyboard review');
    const inFlow = await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('[data-testid="write-flow"]'));
    if (!inFlow) fail('keyboard flow: focus did not move into the review panel');
    await page.locator('[data-testid="confirm-write"]').focus();
    await page.keyboard.press('Enter');
    await expectText(page, '[data-testid="receipt"]', /Receipt GT-/, 'keyboard confirm receipt');
    notes.push('Keyboard-only sign-up (fullscreen): select, review, confirm, receipt verified');
    await page.close();
  }
  // Real city: routed with a fictional-areas notice, results and a picker; never a dead end.
  {
    const { page } = await openState(harness, { tool: 'find', mode: 'inline', width: 340, args: { locationLabel: 'near the office' } });
    await expectText(page, '[data-testid="query-notice-locationUnmatched"]', /fictional/i, 'location notice');
    if ((await page.locator('[data-testid="opportunity-card"]').count()) === 0) fail('location notice: no results shown beside the notice');
    if ((await page.locator('[data-testid^="pick-area-"]').count()) === 0) fail('location notice: no area picker');
    await page.close();
  }
}

async function keyboardAndFocus(harness) {
  for (const surface of SURFACES.filter((s) => !s.prepare)) {
    for (const theme of ['light', 'dark']) {
      const { page } = await openState(harness, { ...surface, theme, height: 1000 });
      const reachable = new Set();
      const missingFocus = [];
      const total = await page.locator(CONTROLS).count() - await page.locator('[role="tab"]:visible[aria-selected="false"]').count();
      for (let i = 0; i < total + 12; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return undefined;
          if (!el.__gtSeen) el.__gtSeen = 'gt' + (window.__gtCounter = (window.__gtCounter || 0) + 1);
          const cs = getComputedStyle(el);
          const hasRing = (parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none') || (cs.boxShadow && cs.boxShadow !== 'none');
          const parentRing = (() => {
            // Fluent draws the focus ring on a pseudo element or wrapper for inputs and tabs.
            const wrap = el.closest('[class*="focus"], .fui-Tab, .fui-Switch, .fui-Select, .fui-Input');
            if (!wrap) return false;
            const w = getComputedStyle(wrap);
            return (parseFloat(w.outlineWidth) > 0 && w.outlineStyle !== 'none') || (w.boxShadow && w.boxShadow !== 'none');
          })();
          return { key: el.__gtSeen + '|' + (el.getAttribute('data-testid') || '') + '|' + (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40), ring: hasRing || parentRing, tag: el.tagName };
        });
        if (!info) continue;
        if (reachable.has(info.key)) continue;
        reachable.add(info.key);
        if (!info.ring && info.tag !== 'INPUT') missingFocus.push(info.key);
      }
      if (reachable.size < total * 0.8) fail(surface.id + ' (' + theme + '): only ' + reachable.size + ' of ' + total + ' controls reachable by Tab');
      if (missingFocus.length) fail(surface.id + ' (' + theme + '): no visible focus indicator on ' + missingFocus.slice(0, 6).join(', '));
      await page.close();
    }
    notes.push(surface.id + ': Tab reaches the controls with a visible focus indicator (light and dark)');
  }
}

async function axeAudit(harness) {
  const serious = [];
  for (const surface of SURFACES.filter((s) => !s.prepare)) {
    for (const theme of ['light', 'dark']) {
      for (const width of [340, 1440]) {
        const { page } = await openState(harness, { ...surface, theme, width, height: 1000 });
        await page.addScriptTag({ content: AXE });
        // Documented axe exclusions (narrow, named, not app code):
        //  - exclude [data-tabster-dummy]: Fluent's focus-trap sentinels (<i aria-hidden>), library-internal.
        //  - landmark-one-main / page-has-heading-one disabled: the harness page is only a host stand-in; SharePoint
        //    supplies the page's main landmark and h1, and the component itself renders its own headings.
        const result = await page.evaluate(() =>
          window.axe.run({ exclude: [['[data-tabster-dummy]']] }, { resultTypes: ['violations'], rules: { 'landmark-one-main': { enabled: false }, 'page-has-heading-one': { enabled: false } } })
        );
        result.violations.forEach((v) => {
          const line = surface.id + ' ' + theme + ' ' + width + 'px: ' + v.id + ' (' + v.impact + ') x' + v.nodes.length + ' — ' + v.nodes[0].target.join(' ');
          if (v.impact === 'serious' || v.impact === 'critical') serious.push(line);
          else notes.push('axe ' + v.impact + ': ' + line);
        });
        await page.close();
      }
    }
  }
  serious.forEach((s) => fail('axe: ' + s));
  notes.push('axe-core ' + (serious.length ? 'found ' + serious.length + ' serious/critical violations' : 'found no serious/critical violations') + ' across 4 surfaces x 2 themes x 2 widths');
}

async function reducedMotion(harness) {
  for (const surface of SURFACES.filter((s) => !s.prepare)) {
    const reduced = await openState(harness, { ...surface, reducedMotion: 'reduce', height: 1000 });
    const running = await reduced.page.evaluate(() =>
      document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().duration > 50).length
    );
    if (running > 0) fail(surface.id + ': ' + running + ' animations still run with prefers-reduced-motion: reduce');
    await reduced.page.close();
    const normal = await openState(harness, { ...surface, reducedMotion: 'no-preference', height: 1000 });
    const animated = await normal.page.evaluate(() => document.getAnimations().length);
    notes.push(surface.id + ': ' + animated + ' animations with motion allowed, ' + running + ' with reduced motion');
    await normal.page.close();
  }
}

async function zoom(harness) {
  // 200% zoom of a 1440px / 760px window leaves 720 / 380 CSS px of layout width.
  for (const surface of SURFACES.filter((s) => !s.prepare)) {
    for (const width of [720, 380]) {
      const { page } = await openState(harness, { ...surface, width, height: 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) fail(surface.id + ' at ' + width + 'px (200% zoom equivalent): horizontal overflow ' + overflow + 'px');
      await page.close();
    }
  }
  notes.push('200% zoom equivalent (720px and 380px layout width): no horizontal overflow on any surface');
}

async function embeddedDialogs(harness) {
  fs.mkdirSync(evidence, { recursive: true });
  for (const [width, height] of [[1220, 850], [340, 460]]) {
    const page = await harness.browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setContent(`<style>body{margin:0}iframe{border:0;width:100%;height:1600px}</style><iframe src="${harness.base}/?tool=find&mode=fullscreen&theme=dark"></iframe>`);
    const frame = page.frameLocator('iframe');
    const card = frame.locator('[data-testid="opportunity-card"][aria-label="Community garden day"]');
    await card.getByRole('button', { name: 'View details' }).click();
    const detail = frame.locator('[data-testid="detail-dialog"]');
    await detail.waitFor({ state: 'visible' });
    await page.waitForTimeout(500);
    const assertVisible = async (element, description) => {
      const box = await element.boundingBox();
      if (!box || box.x < -1 || box.y < -1 || box.x + box.width > width + 1 || box.y + box.height > height + 1) {
        fail(`embedded ${width}x${height}: ${description} is outside the visible host viewport: ${JSON.stringify(box)}`);
      }
    };
    await assertVisible(detail, 'details dialog');
    await assertVisible(detail.getByRole('button', { name: 'Review sign-up' }), 'details action');
    if (await detail.getAttribute('aria-modal') !== 'true') fail('embedded details is not modal');
    await page.screenshot({ path: path.join(evidence, `embedded-details-${width}-dark.png`) });
    await detail.getByRole('button', { name: 'Review sign-up' }).click();
    const review = frame.locator('[data-testid="review-dialog"]');
    await review.waitFor({ state: 'visible' });
    const confirm = review.locator('[data-testid="confirm-write"]');
    await confirm.waitFor({ state: 'visible' });
    await page.waitForTimeout(500);
    await assertVisible(review, 'review dialog');
    await assertVisible(confirm, 'confirm action');
    if (await frame.locator('[data-testid="receipt"]').count()) fail('embedded review showed a receipt before confirmation');
    await page.screenshot({ path: path.join(evidence, `embedded-review-${width}-dark.png`) });
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(500);
    await assertVisible(review, 'review dialog after host scroll');
    await assertVisible(confirm, 'confirm action after host scroll');
    await confirm.click();
    await frame.locator('[data-testid="receipt"]').waitFor({ state: 'visible' });
    await review.getByRole('button', { name: 'Done' }).click();
    if (errors.length) fail(`embedded ${width}x${height}: ` + errors.join(' | '));
    await page.close();
  }
  notes.push('Tall cross-origin embedded host: details, review, actions, scrolling and receipt verified at 1220x850 and 340x460');
  await inlineScrollStable(harness);
}

async function inlineScrollStable(harness) {
  const page = await harness.browser.newPage({ viewport: { width: 760, height: 500 }, reducedMotion: 'reduce' });
  await page.setContent(`<style>body{margin:0}iframe{border:0;width:100%;height:560px;display:block;margin-top:200px;margin-bottom:900px}</style><iframe src="${harness.base}/?tool=find&mode=inline&theme=dark"></iframe>`);
  const frame = page.frameLocator('iframe');
  await frame.locator('[data-testid="opportunity-card"]').first().getByRole('button', { name: 'Show details' }).click();
  const detail = frame.locator('[data-testid="detail-dialog"]');
  await detail.waitFor({ state: 'visible' });
  const heights = [];
  for (const y of [0, 150, 300, 450, 600]) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(500);
    heights.push(Math.round((await detail.boundingBox()).height));
  }
  if (Math.max(...heights) - Math.min(...heights) > 2) fail(`inline details panel height changes while the host scrolls: ${heights.join(', ')}`);
  await page.close();
  notes.push(`Inline details panel keeps a stable height while the host scrolls (${heights[0]}px)`);
}

const harness = await startHarness();
const started = Date.now();
try {
  {
    const { page } = await openState(harness, { tool: 'find', mode: 'fullscreen', width: 1440 });
    const nav = page.getByRole('tablist', { name: 'GiveTime workspace' });
    const firstCard = page.locator('[data-testid="opportunity-card"]').filter({ has: page.getByRole('button', { name: 'Review sign-up', exact: true }) }).first();
    const radius = async (control) => control.evaluate((el) => getComputedStyle(el).borderRadius);
    const buttonRadii = await Promise.all([
      radius(firstCard.getByRole('button', { name: 'Review sign-up', exact: true })),
      radius(firstCard.getByRole('button', { name: 'View details', exact: true })),
      radius(page.getByRole('button', { name: 'Hide filters', exact: true }))
    ]);
    if (new Set(buttonRadii).size !== 1) fail('Button radii do not match: ' + buttonRadii.join(', '));
    for (const [title, action] of [
      ['Community garden day', 'Review sign-up'],
      ['Homework mentoring (online)', 'Cancel sign-up'],
      ['Reading buddies', 'Leave waitlist'],
      ['Weekend meal-pack', 'Join waitlist']
    ]) {
      await btn(cardOf(page, title), 'View details').click();
      const dialog = page.locator('[data-testid="detail-dialog"]');
      const content = dialog.locator('[data-testid="detail-panel"] dl');
      const button = btn(dialog, action);
      await content.locator('dd').last().scrollIntoViewIfNeeded();
      const gap = await button.evaluate((el, contentElement) => el.getBoundingClientRect().top - contentElement.getBoundingClientRect().bottom, await content.elementHandle());
      if (gap < 12) fail(`Details ${action} has only ${gap}px spacing after content`);
      await dialog.getByRole('button', { name: 'Close details' }).click();
    }
    for (const [label, expected] of [['Team-friendly', 'focus-team'], ['Waitlist open', 'focus-waitlistOpen'], ['Recommended', 'focus-recommended']]) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await page.waitForFunction((id) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute('aria-pressed') === 'true', expected);
    }
    for (const [label, selector] of [['My volunteering', '#panel-my [data-testid="upcoming-card"]'], ['Hours & impact', '#panel-hours [data-testid="impact-card"]'], ['Log hours', '#panel-hours [data-testid="log-draft"]']]) {
      await nav.getByRole('tab', { name: label, exact: true }).click();
      await page.locator(selector).waitFor({ state: 'visible' });
      if (await nav.getByRole('tab', { name: label, exact: true }).getAttribute('aria-selected') !== 'true') fail('Tab ' + label + ' was not selected');
    }
    if (await page.locator('#panel-hours [data-testid="impact-card"]').isVisible() || await page.locator('#panel-hours [data-testid="logs-card"]').isVisible()) fail('Log hours should show the draft without the overview');
    const draft = page.locator('#panel-hours [data-testid="log-draft"]');
    const box = await draft.boundingBox();
    if (!box || box.y >= page.viewportSize().height || box.y + box.height <= 0) fail('Log hours draft is outside the viewport');
    await draft.locator('[data-testid="log-hours"]').fill('2');
    await nav.getByRole('tab', { name: 'Hours & impact', exact: true }).click();
    if (!(await page.locator('#panel-hours [data-testid="impact-card"]').isVisible()) || !(await page.locator('#panel-hours [data-testid="logs-card"]').isVisible())) fail('Hours & impact should show the overview');
    await nav.getByRole('tab', { name: 'Log hours', exact: true }).click();
    if (await draft.locator('[data-testid="log-hours"]').inputValue() !== '2') fail('Hours draft was lost when switching menu items');
    await nav.getByRole('tab', { name: 'Discover', exact: true }).click();
    await page.locator('#panel-discover').waitFor({ state: 'visible' });
    await page.locator('[data-testid="demo-banner"]').getByRole('button', { name: 'Reset demo' }).waitFor({ state: 'visible' });
    notes.push('Fullscreen tabs, filters, draft preservation and reset verified');
    await page.close();
  }
  await flowSteps(harness);
  await embeddedDialogs(harness);
  await keyboardAndFocus(harness);
  await axeAudit(harness);
  await reducedMotion(harness);
  await zoom(harness);
  await auditEveryControl(harness);
  await auditEveryControl(harness, WORKFLOW_SURFACES, 'workflow-state control');
} finally {
  await harness.close().catch(() => undefined);
}

fs.mkdirSync(evidence, { recursive: true });fs.writeFileSync(path.join(evidence, 'control-audit.json'), JSON.stringify({ failures, notes }, null, 2));
notes.forEach((n) => console.log(' - ' + n));
console.log('Control audit took ' + Math.round((Date.now() - started) / 1000) + 's');
if (failures.length) {
  console.error('\nFAILED (' + failures.length + '):');
  failures.forEach((f) => console.error(' - ' + f));
  process.exitCode = 1;
} else {
  console.log('audit:controls passed');
}
