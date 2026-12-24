import fs from 'node:fs';
import path from 'node:path';
import { evidence, openState, startHarness } from './lib-harness.mjs';

/**
 * Click-reached workflow captures. Every screenshot is taken after activating real controls in the real components
 * (production MockGiveTimeService, or the test-only fake for failure and stale-capacity states). Each capture also
 * asserts the text that proves the state, then fails on runtime errors and horizontal overflow.
 */
const card = (page, title) => page.locator('[data-testid="opportunity-card"][aria-label="' + title + '"]');
const button = (scope, name) => scope.locator('button').filter({ hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') });
const flow = (page) => page.locator('[data-testid="write-flow"]');
const waitStep = (page, step) => page.locator('[data-testid="write-flow"][data-step="' + step + '"]').waitFor({ timeout: 8000 });
const settle = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function fillLog(page, subject, date, hours, type) {
  const draft = page.locator('[data-testid="log-draft"]');
  await draft.locator('select[data-testid="log-subject"]').selectOption(subject);
  await draft.locator('input[data-testid="log-date"]').fill(date);
  await draft.locator('input[data-testid="log-hours"]').fill(String(hours));
  await draft.locator('input[data-testid="' + type + '"]').check({ force: true });
  await settle(page);
}

/** id, open options, and an async script that calls shot(label, mustMatch, mustNotMatch) at each captured state. */
export const SCENARIOS = [
  {
    id: 'signup',
    open: { tool: 'find', mode: 'inline', theme: 'light', width: 340 },
    run: async (page, shot) => {
      await button(card(page, 'Community garden day'), 'Review sign-up').click();
      await waitStep(page, 'review');
      await shot('review', /Nothing is saved until you confirm/, /Receipt GT-|\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/, 340, 'light');
      await page.locator('[data-testid="confirm-write"]').click();
      await waitStep(page, 'receipt');
      await shot('receipt', /Receipt GT-\d{8}-\d{4}/, undefined, 340, 'light');
    }
  },
  {
    id: 'signup-760-dark',
    open: { tool: 'find', mode: 'inline', theme: 'dark', width: 760 },
    run: async (page, shot) => {
      await button(card(page, 'Community garden day'), 'Review sign-up').click();
      await waitStep(page, 'review');
      await page.locator('[data-testid="confirm-write"]').click();
      await waitStep(page, 'receipt');
      await shot('receipt', /Receipt GT-\d{8}-\d{4}/, undefined, 760, 'dark');
      await button(page, 'Done').click();
      await shot('pinned-card', /signed up/i, undefined, 760, 'dark');
    }
  },
  {
    id: 'waitlist',
    open: { tool: 'find', mode: 'inline', theme: 'light', width: 760, args: { focus: 'waitlistOpen' } },
    run: async (page, shot) => {
      await button(card(page, 'Weekend meal-pack'), 'Join waitlist').click();
      await waitStep(page, 'review');
      await shot('review', /You would be \d+ of \d+/, /Receipt GT-/, 760, 'light');
      await page.locator('[data-testid="confirm-write"]').click();
      await waitStep(page, 'receipt');
      await shot('receipt', /Waitlist position \d+ of \d+/, /You are signed up/, 760, 'light');
    }
  },
  {
    id: 'cancel-normal',
    open: { tool: 'show', mode: 'inline', theme: 'light', width: 760 },
    run: async (page, shot) => {
      await button(page.locator('[data-testid="upcoming-row"]', { hasText: 'Shoreline clean-up' }), 'Cancel sign-up').click();
      await waitStep(page, 'review');
      await shot('review', /If you cancel/, /Late cancellation/, 760, 'light');
      await page.locator('[data-testid="confirm-write"]').click();
      await waitStep(page, 'receipt');
      await shot('receipt', /released/i, /late cancellation/i, 760, 'light');
    }
  },
  {
    id: 'cancel-late',
    open: { tool: 'show', mode: 'inline', theme: 'light', width: 340 },
    run: async (page, shot) => {
      await button(page.locator('[data-testid="next-commitment"]'), 'Cancel sign-up').click();
      await waitStep(page, 'review');
      await shot('review', /Late cancellation/, undefined, 340, 'light');
      await page.locator('[data-testid="confirm-write"]').click();
      await waitStep(page, 'receipt');
      await shot('receipt', /late cancellation/i, undefined, 340, 'light');
    }
  },
  {
    id: 'leave-waitlist',
    open: { tool: 'show', mode: 'inline', theme: 'dark', width: 340 },
    run: async (page, shot) => {
      await button(page.locator('[data-testid="waitlist-row"]'), 'Leave waitlist').click();
      await waitStep(page, 'review');
      await shot('review', /Leaving removes your place/, /Receipt GT-/, 340, 'dark');
      await page.locator('[data-testid="confirm-write"]').click();
      await waitStep(page, 'receipt');
      await shot('receipt', /left the waitlist|Removed from the waitlist/i, undefined, 340, 'dark');
    }
  },
  {
    id: 'acknowledge',
    open: { tool: 'show', mode: 'inline', theme: 'light', width: 760 },
    run: async (page, shot) => {
      await shot('notices-before', /Acknowledge/, undefined, 760, 'light');
      await button(page, 'Acknowledge').first().click();
      await page.locator('[data-testid="status-region"]', { hasText: /acknowledged\. Receipt GT-/ }).waitFor({ timeout: 8000 });
      await shot('receipt', /acknowledged\. Receipt GT-/, undefined, 760, 'light');
    }
  },
  {
    id: 'log-inline',
    open: { tool: 'log', mode: 'inline', theme: 'light', width: 760 },
    run: async (page, shot) => {
      await shot('draft-empty', /Review hours/, undefined, 760, 'light');
      await fillLog(page, 'charity:CH-02', '2026-03-09', 2, 'time-personal');
      await shot('draft-filled', /Review hours/, undefined, 760, 'light');
      await button(page, 'Review hours').click();
      await page.locator('[data-testid="log-review"]').waitFor({ timeout: 8000 });
      await shot('review', /pending|verification|review/i, /Receipt/, 760, 'light');
      await page.locator('[data-testid="confirm-hours"]').click();
      await page.locator('[data-testid="receipt"]').waitFor({ timeout: 8000 });
      await shot('pending-receipt', /Not counted in your impact until a coordinator reviews it/, /Verified\./, 760, 'light');
    }
  },
  {
    id: 'log-fullscreen',
    open: { tool: 'log', mode: 'fullscreen', theme: 'dark', width: 1440 },
    run: async (page, shot) => {
      await fillLog(page, 'charity:CH-02', '2026-03-09', 2, 'time-leave');
      await button(page, 'Review hours').click();
      await page.locator('[data-testid="log-review"]').waitFor({ timeout: 8000 });
      await shot('review', /allowance/i, /Receipt/, 1440, 'dark');
      await page.locator('[data-testid="confirm-hours"]').click();
      await page.locator('[data-testid="receipt"]').waitFor({ timeout: 8000 });
      await shot('pending-receipt', /pending/i, undefined, 1440, 'dark');
    }
  },
  {
    id: 'resubmit',
    open: { tool: 'log', mode: 'inline', theme: 'light', width: 340 },
    run: async (page, shot) => {
      await page.locator('[data-testid="fixable-row"] [data-testid="resubmit-draft"]').click();
      await page.locator('[data-testid="correcting-note"]').waitFor({ timeout: 8000 });
      await shot('correcting', /./, undefined, 340, 'light');
      await page.locator('[data-testid="log-draft"] input[data-testid="log-hours"]').fill('2.5');
      await settle(page);
      await button(page, 'Review hours').click();
      await page.locator('[data-testid="log-review"]').waitFor({ timeout: 8000 });
      await page.locator('[data-testid="confirm-hours"]').click();
      await page.locator('[data-testid="receipt"]').waitFor({ timeout: 8000 });
      await shot('resubmitted-receipt', /pending/i, undefined, 340, 'light');
    }
  },
  {
    id: 'stale-capacity',
    open: { tool: 'find', mode: 'inline', theme: 'light', width: 340, args: { cause: 'food' }, extra: { fake: '1' } },
    run: async (page, shot) => {
      await button(card(page, 'Evening food-bank sorting'), 'Review sign-up').click();
      await waitStep(page, 'review');
      await page.evaluate(() => window.__GT__.fake.fillOpportunity('OPP-02', 3));
      await page.locator('[data-testid="confirm-write"]').click();
      await button(page, 'Check again').waitFor({ timeout: 8000 });
      await shot('capacity-lost', /not signed up\. It has no waitlist/, /Receipt GT-/, 340, 'light');
      await button(page, 'Check again').click();
      await waitStep(page, 'blocked');
      await shot('rechecked', /full/i, /Receipt GT-/, 340, 'light');
    }
  },
  {
    id: 'virtual-overlap',
    open: { tool: 'find', mode: 'inline', theme: 'light', width: 340 },
    run: async (page, shot) => {
      await page.locator('[data-testid="show-more"]').click();
      await button(card(page, 'Digital-skills coaching (online)'), 'Review sign-up').click();
      await waitStep(page, 'review');
      await shot('overlap-warning', /Check before you confirm/, undefined, 340, 'light');
      const confirm = page.locator('[data-testid="confirm-write"]');
      if (!(await confirm.isDisabled())) throw new Error('virtual-overlap: Confirm must be disabled until acknowledged');
      await flow(page).locator('input[type="checkbox"]').check({ force: true });
      if (await confirm.isDisabled()) throw new Error('virtual-overlap: Confirm should enable after acknowledgement');
      await shot('acknowledged', /Check before you confirm/, undefined, 340, 'light');
    }
  },
  {
    id: 'duplicate-signup',
    open: { tool: 'find', mode: 'inline', theme: 'light', width: 340, extra: { fake: '1' } },
    run: async (page, shot) => {
      await button(card(page, 'Community garden day'), 'Review sign-up').click();
      await waitStep(page, 'review');
      await page.evaluate(() => window.__GT__.fake.confirmSignUp({ opportunityId: 'OPP-09', idempotencyKey: 'elsewhere-1' }));
      await page.locator('[data-testid="confirm-write"]').click();
      await page.locator('[data-testid="write-flow"]:not([data-step="review"]):not([data-step="submitting"])').waitFor({ timeout: 8000 });
      await shot('duplicate-blocked', /already signed up/i, /Sign-up confirmed/, 340, 'light');
    }
  },
  {
    id: 'log-validation',
    open: { tool: 'log', mode: 'inline', theme: 'dark', width: 340 },
    run: async (page, shot) => {
      await fillLog(page, 'charity:CH-02', '2026-03-09', 17, 'time-personal');
      await shot('hours-too-high', /Hours must be between/, undefined, 340, 'dark');
      await fillLog(page, 'charity:CH-05', '2026-02-18', 2, 'time-personal');
      await shot('duplicate-entry', /already logged these hours/, undefined, 340, 'dark');
    }
  }
];

export async function run() {
  fs.mkdirSync(evidence, { recursive: true });
  const harness = await startHarness();
  const failures = [];
  const shots = [];
  try {
    for (const scenario of SCENARIOS) {
      const { page, errors } = await openState(harness, { ...scenario.open, height: scenario.open.mode === 'fullscreen' ? 900 : 1000 });
      const shot = async (label, mustMatch, mustNotMatch, width, theme) => {
        await settle(page);
        const name = 'flow-' + scenario.id + '-' + label + '-' + width + '-' + theme;
        const file = path.join(evidence, name + '.png');
        await page.locator('#root').screenshot({ path: file });
        shots.push(name);
        const body = await page.locator('#root').innerText();
        if (mustMatch && !mustMatch.test(body)) failures.push(name + ': expected text ' + mustMatch + ' was not visible');
        if (mustNotMatch && mustNotMatch.test(body)) failures.push(name + ': unexpected text ' + mustNotMatch + ' is visible');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 1) failures.push(name + ': horizontal overflow of ' + overflow + 'px');
        const clipped = await page.evaluate(() =>
          Array.prototype.filter
            .call(document.querySelectorAll('[data-testid="root"] *, #root *'), (el) => {
              const cs = getComputedStyle(el);
              if (el.getAttribute('data-testid') === 'status-region' && cs.clipPath === 'inset(50%)') return false;
              return el.getClientRects().length > 0 && el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && cs.overflowX === 'hidden' && cs.textOverflow !== 'ellipsis';
            })
            .slice(0, 3)
            .map((el) => (el.textContent || '').trim().slice(0, 30))
        );
        if (clipped.length) failures.push(name + ': clipped text: ' + clipped.join(' | '));
      };
      try {
        await scenario.run(page, shot);
      } catch (error) {
        failures.push(scenario.id + ': ' + (error && error.message ? error.message.split('\n').slice(0, 6).join(' / ') : String(error)));
      }
      if (errors.length) failures.push(scenario.id + ': runtime errors: ' + errors.join(' | '));
      await page.close();
    }
  } finally {
    await harness.close();
  }
  console.log('Captured ' + shots.length + ' click-reached workflow screenshots in ' + SCENARIOS.length + ' scenarios');
  if (failures.length) {
    console.error('\nFAILED (' + failures.length + '):');
    failures.forEach((f) => console.error(' - ' + f));
    process.exitCode = 1;
  } else {
    console.log('capture:workflows passed');
  }
}

if (import.meta.url === new URL('file:///' + process.argv[1].replace(/\\/g, '/')).href) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
