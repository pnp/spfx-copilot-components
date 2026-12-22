import * as React from 'react';
import { Root, createRoot } from 'react-dom/client';

import { createFixedClock } from '../domain/clock';
import { MockGiveTimeEngine } from '../domain/MockGiveTimeService';
import { FakeGiveTimeService } from '../domain/testing/FakeGiveTimeService.testing';
import { MemoryStorage } from '../domain/testing/testSupport.testing';
import { MODEL_CONTEXT_BUDGET_BYTES, utf8ByteLength } from '../domain/modelContext';
import { OverlayStore } from '../domain/overlay';
import { RawArguments } from '../domain/normalise';
import GiveTimeSurface, { GiveTimeTool } from './GiveTimeSurface';

type Act = (callback: () => unknown) => Promise<void>;
const act = (React as unknown as { act: Act }).act;

const clock = createFixedClock('2026-03-10');

interface IMount {
  container: HTMLElement;
  publish: jest.Mock<void, [string]>;
  fullscreen: jest.Mock<Promise<boolean>, []>;
  unmount: () => Promise<void>;
  fake: FakeGiveTimeService;
}

const roots: Root[] = [];

async function mount(
  tool: GiveTimeTool,
  options: { args?: RawArguments; mode?: 'inline' | 'fullscreen'; offerFullscreen?: boolean; publishFailed?: boolean; storage?: Storage } = {}
): Promise<IMount & { retry: jest.Mock }> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  const publish = jest.fn<void, [string]>();
  const retry = jest.fn();
  const fullscreen = jest.fn<Promise<boolean>, []>(() => Promise.resolve(true));
  const store = new OverlayStore(options.storage, clock);
  const engine = new MockGiveTimeEngine(store, clock);
  const service = new FakeGiveTimeService(engine, store, clock);
  await act(async () => {
    root.render(
      <GiveTimeSurface
        tool={tool}
        properties={options.args || {}}
        theme="light"
        targetDocument={document}
        displayMode={options.mode || 'inline'}
        onRequestFullscreen={options.offerFullscreen ? fullscreen : undefined}
        publish={publish}
        publishState={options.publishFailed ? { status: 'failed', message: 'bridge down' } : { status: 'idle' }}
        retryPublish={retry}
        service={service}
        clock={clock}
      />
    );
  });
  await settle();
  return {
    container,
    publish,
    fullscreen,
    retry,
    fake: service,
    unmount: async () => {
      await act(async () => root.unmount());
    }
  };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function waitFor(condition: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (condition()) return;
    await settle();
  }
  throw new Error('Timed out waiting for ' + what + ' — surface text: ' + (document.body.textContent || '').slice(0, 700));
}

const byId = (scope: ParentNode, id: string): HTMLElement | undefined =>
  (scope.querySelector('[data-testid="' + id + '"]') as HTMLElement | null) || undefined;
const allById = (scope: ParentNode, id: string): HTMLElement[] => Array.prototype.slice.call(scope.querySelectorAll('[data-testid="' + id + '"]'));
const text = (el: Element | undefined): string => (el && el.textContent) || '';

const inputOf = (scope: ParentNode, id: string): HTMLInputElement | HTMLSelectElement => {
  const el = byId(scope, id) as HTMLElement | undefined;
  if (!el) throw new Error('No control ' + id);
  return (el.tagName === 'INPUT' || el.tagName === 'SELECT' ? el : el.querySelector('input,select')) as HTMLInputElement;
};

const cardFor = (scope: ParentNode, title: string): HTMLElement => {
  const card = allById(scope, 'opportunity-card').filter((c) => c.getAttribute('aria-label') === title)[0];
  if (!card) throw new Error('No card for ' + title);
  return card;
};

const buttonIn = (scope: ParentNode, label: string): HTMLButtonElement => {
  const found = Array.prototype.slice
    .call(scope.querySelectorAll('button'))
    .filter((b: HTMLButtonElement) => (b.textContent || '').trim() === label || b.getAttribute('aria-label') === label)[0] as HTMLButtonElement | undefined;
  if (!found) throw new Error('No button "' + label + '"');
  return found;
};

const hasButton = (scope: ParentNode, label: string): boolean =>
  Array.prototype.slice.call(scope.querySelectorAll('button')).some((b: HTMLButtonElement) => (b.textContent || '').trim() === label);

async function click(el: Element): Promise<void> {
  await act(async () => {
    (el as HTMLElement).click();
  });
  await settle();
}

const status = (container: HTMLElement): string => text(byId(container, 'status-region'));
const utf8 = utf8ByteLength;

beforeAll(() => {
  // Fluent's MessageBar and Tabs observe size; jsdom has no ResizeObserver.
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    public observe(): void {}
    public unobserve(): void {}
    public disconnect(): void {}
  };
});

afterEach(async () => {
  while (roots.length) {
    const root = roots.pop() as Root;
    await act(async () => root.unmount());
  }
  document.body.innerHTML = '';
});

describe('inline discovery', () => {
  test('shows seeded opportunities with capacity text and publishes a bounded summary on load', async () => {
    const m = await mount('find');
    expect(text(byId(m.container, 'surface-heading'))).toBe('GiveTime');
    const cards = allById(m.container, 'opportunity-card');
    expect(cards.length).toBe(3);
    expect(text(cards[0])).toMatch(/\d+ spaces? left/);
    expect(text(cards[0])).not.toMatch(/\d+ of \d+ confirmed|minimum of|needs \d+ more/i);
    expect((text(cards[0]).match(/Sat 14 Mar/g) || []).length).toBe(1);
    expect(text(m.container)).toMatch(/fictional/i);
    expect(m.publish).toHaveBeenCalled();
    m.publish.mock.calls.forEach(([summary]) => expect(utf8(summary)).toBeLessThanOrEqual(MODEL_CONTEXT_BUDGET_BYTES));
    expect(allById(m.container, 'capacity-ribbon').length).toBe(3);
    await click(buttonIn(cards[0], 'Show details'));
    expect(text(byId(document.body, 'detail-panel'))).toMatch(/commitment/i);
    expect(byId(document.body, 'detail-dialog')?.getAttribute('aria-modal')).toBe('true');
    await click(buttonIn(byId(document.body, 'detail-dialog') as HTMLElement, 'Close details'));
    expect(byId(document.body, 'detail-dialog')).toBeUndefined();
    await click(byId(m.container, 'show-more') as HTMLElement);
    expect(allById(m.container, 'opportunity-card').length).toBe(12);
    const full = cardFor(m.container, 'Weekend meal-pack');
    expect(text(byId(full, 'capacity-ribbon'))).toBe('0 spaces left');
    expect(text(full)).toMatch(/Full, waitlist open/);
  });

  test('an overlapping activity is blocked at review with a visible reason and nothing is written', async () => {
    const m = await mount('find');
    await click(buttonIn(cardFor(m.container, 'Riverside litter pick'), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'blocked', 'blocked step');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/overlaps your commitment .Shoreline clean-up./);
    expect(byId(m.container, 'confirm-write')).toBeUndefined();
    await click(buttonIn(m.container, 'Close'));
    await waitFor(() => !byId(m.container, 'write-flow'), 'flow closed');
    expect(hasButton(cardFor(m.container, 'Riverside litter pick'), 'Review sign-up')).toBe(true);
  });

  test('sign-up needs review, explicit confirmation and a receipt, then the card and summary change', async () => {
    const m = await mount('find');
    const title = 'Community garden day';
    await click(buttonIn(cardFor(m.container, title), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    expect(byId(m.container, 'receipt')).toBeUndefined();
    expect(text(byId(m.container, 'write-flow'))).toMatch(/Nothing is saved until you confirm/);

    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(text(byId(m.container, 'receipt'))).toMatch(/Receipt GT-\d{8}-\d{4}/);
    expect(status(m.container)).toMatch(/Sign-up confirmed\. Receipt GT-/);

    await click(buttonIn(m.container, 'Done'));
    await waitFor(() => !byId(m.container, 'write-flow'), 'flow closed');
    // The card you just changed is pinned first with its confirmed state, so it never looks like it vanished.
    const again = allById(m.container, 'opportunity-card')[0];
    expect(again.getAttribute('aria-label')).toBe(title);
    expect(text(again)).toMatch(/signed up/i);
    expect(hasButton(again, 'Cancel sign-up')).toBe(true);
    expect(allById(m.container, 'opportunity-card').length).toBe(3);
    expect(allById(m.container, 'opportunity-card').some((c) => c.getAttribute('aria-label') === title && hasButton(c, 'Review sign-up'))).toBe(false);
    expect(m.publish.mock.calls.some(([s]) => /GT-\d{8}-\d{4}/.test(s))).toBe(true);
  });

  test('Back from the review gives visible feedback and changes nothing', async () => {
    const m = await mount('find');
    const title = 'Community garden day';
    await click(buttonIn(cardFor(m.container, title), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    await click(buttonIn(m.container, 'Back'));
    await waitFor(() => !byId(m.container, 'write-flow'), 'flow closed');
    expect(status(m.container)).toMatch(/no changes made/i);
    expect(hasButton(cardFor(m.container, title), 'Review sign-up')).toBe(true);
  });

  test('a full activity offers the waitlist and joining shows an honest position', async () => {
    const m = await mount('find', { args: { focus: 'waitlistOpen' } });
    const title = 'Weekend meal-pack';
    await click(buttonIn(cardFor(m.container, title), 'Join waitlist'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    expect(byId(m.container, 'write-flow')?.getAttribute('data-kind')).toBe('joinWaitlist');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/none left; this activity is full/);
    expect(text(byId(m.container, 'write-flow'))).toMatch(/You would be \d+ of \d+/);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(status(m.container)).toMatch(/Added to the waitlist\. Receipt GT-/);
  });

  test('changing a filter re-queries and shows the scope in the hero', async () => {
    const m = await mount('find');
    const before = text(byId(m.container, 'hero-subtitle'));
    const toggle = byId(m.container, 'filter-virtual') as HTMLInputElement;
    await click(toggle);
    await waitFor(() => text(byId(m.container, 'hero-subtitle')) !== before, 'scope change');
    expect(text(byId(m.container, 'hero-subtitle'))).toMatch(/online|virtual/i);
    await waitFor(() => allById(m.container, 'opportunity-card').every((c) => /Online/.test(text(c))), 'only online cards');
  });

  test('a real city is routed with a fictional-areas notice, recommended results and an area picker', async () => {
    const m = await mount('find', { args: { locationLabel: 'London' } });
    const notice = byId(m.container, 'query-notice-locationUnmatched');
    expect(notice).toBeDefined();
    expect(text(notice)).toMatch(/fictional/i);
    expect(text(notice)).not.toContain('\u2014');
    expect(allById(m.container, 'opportunity-card').length).toBeGreaterThan(0);
    await click(byId(m.container, 'pick-area-Riverside') as HTMLElement);
    await waitFor(
      () => {
        const cards = allById(m.container, 'opportunity-card');
        return !byId(m.container, 'query-notice-locationUnmatched') && cards.length > 0 && /Riverside/.test(text(byId(m.container, 'hero-subtitle')));
      },
      'results scoped to Riverside'
    );
    expect(allById(m.container, 'opportunity-card').some((c) => /Riverside litter pick/.test(text(c)))).toBe(true);
    expect(allById(m.container, 'opportunity-card').every((c) => !/Millbrook/.test(text(c)))).toBe(true);
    expect(status(m.container)).toMatch(/fictional areas/i);
  });

  test('invalid and overlong arguments produce visible notices rather than being dropped', async () => {
    const m = await mount('find', { args: { dateFrom: 'next month', locationLabel: 'x'.repeat(120), cause: 'knitting' } });
    const notices = allById(m.container, 'arg-notice').concat(allById(m.container, 'query-notice-locationTooLong'));
    expect(notices.length).toBeGreaterThanOrEqual(2);
    expect(text(m.container)).toMatch(/dateFrom|date/i);
    expect(allById(m.container, 'opportunity-card').length).toBeGreaterThan(0);
  });

  test('an empty filtered result explains itself and the widen action recovers', async () => {
    const m = await mount('find', { args: { cause: 'animals', virtualOnly: true } });
    expect(byId(m.container, 'empty-state')).toBeDefined();
    const widen = byId(m.container, 'widen');
    if (widen) {
      await click(widen);
    } else {
      await click(byId(m.container, 'clear-from-empty') as HTMLElement);
    }
    await waitFor(() => allById(m.container, 'opportunity-card').length > 0, 'results after recovering');
  });

  test('requests fullscreen only through a control the host allows', async () => {
    const without = await mount('find');
    expect(without.container.querySelector('[aria-label="Open full workspace"]')).toBeNull();
    const withIt = await mount('find', { offerFullscreen: true });
    const control = buttonIn(withIt.container, 'Open full workspace');
    expect(control.textContent).toBe('');
    expect(control.closest('[data-testid="hero"]')).toBe(byId(withIt.container, 'hero'));
    await click(control);
    expect(withIt.fullscreen).toHaveBeenCalledTimes(1);
  });

  test('a failed model-context update is visible and Retry calls the host', async () => {
    const m = await mount('find', { publishFailed: true });
    expect(text(byId(m.container, 'publish-failed'))).toMatch(/Copilot couldn.t be updated/);
    await click(buttonIn(byId(m.container, 'publish-failed') as HTMLElement, 'Retry'));
    expect(m.retry).toHaveBeenCalledTimes(1);
  });
});

describe('inline my volunteering', () => {
  test('shows verified and pending hours separately and the allowance as three figures', async () => {
    const m = await mount('show');
    expect(text(byId(m.container, 'upcoming-card'))).toMatch(/Also coming up/);
    expect(text(byId(m.container, 'upcoming-card'))).not.toMatch(/Homework mentoring/);
    expect(text(byId(m.container, 'hero'))).toMatch(/confirmed sign-ups?/i);
    expect(text(byId(m.container, 'verified-hours'))).toMatch(/14 hours/);
    expect(text(byId(m.container, 'pending-hours'))).toMatch(/3 hours/);
    expect(text(byId(m.container, 'allowance-used'))).toMatch(/4 hours/);
    expect(text(byId(m.container, 'allowance-reserved'))).toMatch(/3 hours/);
    expect(text(byId(m.container, 'allowance-available'))).toMatch(/9 hours/);
    expect(text(byId(m.container, 'allowance-card'))).toMatch(/not used yet/i);
  });

  test('late cancellation is announced before review and recorded as late after confirmation', async () => {
    const m = await mount('show');
    const next = byId(m.container, 'next-commitment') as HTMLElement;
    expect(text(next)).toMatch(/Homework mentoring/);
    expect(text(next)).toMatch(/late cancellation/i);
    await click(buttonIn(next, 'Cancel sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/Late cancellation/);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(status(m.container)).toMatch(/Sign-up cancelled\. Receipt GT-/);
    await click(buttonIn(m.container, 'Done'));
    await waitFor(() => !/Homework mentoring/.test(text(byId(m.container, 'next-commitment'))), 'next commitment moved on');
  });

  test('keeping a sign-up from the cancel review is acknowledged and nothing changes', async () => {
    const m = await mount('show');
    await click(buttonIn(byId(m.container, 'next-commitment') as HTMLElement, 'Cancel sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    await click(buttonIn(m.container, 'Keep my sign-up'));
    await waitFor(() => !byId(m.container, 'write-flow'), 'flow closed');
    expect(status(m.container)).toMatch(/unchanged/i);
    expect(text(byId(m.container, 'next-commitment'))).toMatch(/Homework mentoring/);
  });

  test('leaving the waitlist is reviewed, confirmed and receipted', async () => {
    const m = await mount('show');
    const row = byId(m.container, 'waitlist-row') as HTMLElement;
    await click(buttonIn(row, 'Leave waitlist'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(status(m.container)).toMatch(/Removed from the waitlist\. Receipt GT-/);
  });

  test('an organiser change can be acknowledged and shows a receipt', async () => {
    const m = await mount('show');
    const before = allById(m.container, 'user-notice').length;
    expect(before).toBeGreaterThan(0);
    await click(buttonIn(m.container, 'Acknowledge'));
    await waitFor(() => /acknowledged\. Receipt GT-/.test(status(m.container)), 'acknowledge receipt');
    expect(allById(m.container, 'user-notice').length).toBe(before - 1);
  });

  test('Reset demo clears the session and says so', async () => {
    const m = await mount('show');
    await click(buttonIn(byId(m.container, 'next-commitment') as HTMLElement, 'Cancel sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    await click(buttonIn(m.container, 'Done'));
    await click(buttonIn(m.container, 'Reset demo'));
    await waitFor(() => /Homework mentoring/.test(text(byId(m.container, 'next-commitment'))), 'seed restored');
    expect(status(m.container)).toMatch(/reset|cleared/i);
  });

  test('an unsupported year shows a notice and falls back to the current year', async () => {
    const m = await mount('show', { args: { year: 2019 } });
    expect(allById(m.container, 'arg-notice').length + (text(m.container).match(/2019/g) || []).length).toBeGreaterThan(0);
    expect(text(byId(m.container, 'impact-card'))).toMatch(/2026/);
  });
});

describe('fullscreen workspace', () => {
  test('hours and log tabs show their views without losing the draft', async () => {
    const m = await mount('find', { mode: 'fullscreen' });
    const tab = (id: string): HTMLElement => m.container.querySelector('#tab-' + id) as HTMLElement;
    const hoursPanel = m.container.querySelector('#panel-hours') as HTMLElement;
    await click(tab('log'));
    await waitFor(() => !!byId(hoursPanel, 'log-draft'), 'log draft');
    const draft = byId(hoursPanel, 'log-draft') as HTMLElement;
    expect(hoursPanel.getAttribute('aria-labelledby')).toBe('tab-log');
    expect(byId(hoursPanel, 'impact-card')?.closest('[hidden]')).not.toBeNull();
    expect(byId(hoursPanel, 'logs-card')?.closest('[hidden]')).not.toBeNull();
    await setValue(inputOf(draft, 'log-hours'), '2');

    await click(tab('hours'));
    const impact = byId(hoursPanel, 'impact-card') as HTMLElement;
    expect(impact.closest('[hidden]')).toBeNull();
    expect(byId(hoursPanel, 'logs-card')?.closest('[hidden]')).toBeNull();
    expect(hoursPanel.getAttribute('aria-labelledby')).toBe('tab-hours');

    await click(tab('log'));
    expect(inputOf(draft, 'log-hours').value).toBe('2');
    expect(hoursPanel.getAttribute('aria-labelledby')).toBe('tab-log');
  });

  test('has four tabs, switching changes the visible panel and keeps state', async () => {
    const m = await mount('find', { mode: 'fullscreen' });
    const tabs = Array.prototype.slice.call(m.container.querySelectorAll('[role="tab"]')) as HTMLElement[];
    expect(tabs.length).toBe(4);
    ['Discover', 'My volunteering', 'Hours & impact', 'Log hours'].forEach((label, i) => expect(text(tabs[i])).toContain(label));
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(hasButton(m.container, 'Open full workspace')).toBe(false);

    await click(tabs[1]);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    const panel = (id: string): HTMLElement => m.container.querySelector('#panel-' + id) as HTMLElement;
    expect(panel('my').hidden).toBe(false);
    expect(panel('discover').hidden).toBe(true);
    expect(panel('hours').hidden).toBe(true);
    await waitFor(() => !!byId(panel('my'), 'next-commitment'), 'my volunteering content');

    await click(tabs[2]);
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(panel('hours').hidden).toBe(false);
    expect(panel('my').hidden).toBe(true);
    await waitFor(() => !!byId(panel('hours'), 'log-draft'), 'hours content');
    expect(byId(panel('hours'), 'review-disabled-reason')).toBeDefined();
    expect(text(byId(panel('hours'), 'allowance-available'))).toMatch(/9 hours/);

    await click(tabs[0]);
    expect(panel('discover').hidden).toBe(false);
    expect(allById(panel('discover'), 'opportunity-card').length).toBeGreaterThan(0);
  });

  test('selecting a card opens and closes an overlay with every required section', async () => {
    const m = await mount('find', { mode: 'fullscreen' });
    expect(byId(document.body, 'detail-panel')).toBeUndefined();
    await click(buttonIn(cardFor(m.container, 'Community garden day'), 'View details'));
    await waitFor(() => !!byId(document.body, 'detail-panel'), 'details open');
    const detail = text(byId(document.body, 'detail-panel'));
    ['Role', 'Commitment', 'Coordinator', 'Accessibility', 'Requirements', 'What to bring', 'Cancellation'].forEach((label) =>
      expect(detail.toLowerCase()).toContain(label.toLowerCase())
    );
    expect(byId(document.body, 'detail-dialog')?.getAttribute('aria-modal')).toBe('true');
    await click(buttonIn(byId(document.body, 'detail-dialog') as HTMLElement, 'Close details'));
    expect(byId(document.body, 'detail-dialog')).toBeUndefined();
    await click(buttonIn(cardFor(m.container, 'Riverside litter pick'), 'View details'));
    expect(text(byId(document.body, 'detail-panel'))).toContain('Kestrelmoor Shoreline Guild');
  });

  test('sign-up works from the fullscreen detail panel and write buttons lock while a flow is open', async () => {
    const m = await mount('find', { mode: 'fullscreen' });
    await click(buttonIn(cardFor(m.container, 'Community garden day'), 'View details'));
    await click(buttonIn(byId(document.body, 'detail-dialog') as HTMLElement, 'Review sign-up'));
    expect(byId(document.body, 'detail-dialog')).toBeUndefined();
    await waitFor(() => byId(document.body, 'write-flow')?.getAttribute('data-step') === 'review', 'review step');
    expect(byId(document.body, 'review-dialog')).toBeDefined();
    const other = cardFor(m.container, 'Dog-walking morning');
    expect(buttonIn(other, 'Review sign-up').disabled).toBe(true);
    await click(byId(document.body, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(document.body, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(text(byId(document.body, 'receipt'))).toMatch(/GT-\d{8}-\d{4}/);
  });

  test('fullscreen hero shows filtered opportunity and category counts', async () => {
    const m = await mount('find', { mode: 'fullscreen' });
    expect(text(byId(m.container, 'surface-heading'))).toBe('GiveTime');
    const facts = byId(m.container, 'hero-facts') as HTMLElement;
    expect(text(facts)).toMatch(/Opportunities12/);
    expect(text(facts)).toMatch(/Team-friendly3/);
    expect(text(facts)).toMatch(/Needs people2/);
  });

  test('fullscreen filters start open, can be collapsed, and Clear appears only when a filter is on', async () => {
    const m = await mount('find', { mode: 'fullscreen' });
    expect(allById(m.container, 'focus-recommended').length).toBe(1);
    expect(byId(m.container, 'filter-virtual')).toBeDefined();
    expect(byId(m.container, 'clear-filters')).toBeUndefined();
    expect(text(byId(m.container, 'focus-weekend'))).toBe('Weekend');
    await click(byId(m.container, 'focus-weekend') as HTMLElement);
    await waitFor(() => (byId(m.container, 'focus-weekend') as HTMLElement).getAttribute('aria-pressed') === 'true', 'weekend focus on');
    await click(byId(m.container, 'toggle-filters') as HTMLElement);
    expect(byId(m.container, 'filter-virtual')).toBeUndefined();
    await click(byId(m.container, 'toggle-filters') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'filter-virtual'), 'more filters open');
    await click(byId(m.container, 'filter-virtual') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'clear-filters'), 'clear filters');
    expect(byId(m.container, 'filters-active')).toBeUndefined();
    await click(byId(m.container, 'clear-filters') as HTMLElement);
    await waitFor(() => !byId(m.container, 'clear-filters'), 'cleared');
    expect(status(m.container)).toMatch(/Filters cleared/);
    expect(byId(m.container, 'status-message')).toBeUndefined();
  });

  test('every status badge carries an icon as well as text, so status is never colour alone', async () => {
    const m = await mount('find');
    const badges = Array.prototype.slice.call(m.container.querySelectorAll('[data-testid="opportunity-card"] [data-status]')) as HTMLElement[];
    expect(badges.length).toBeGreaterThan(0);
    badges.forEach((b) => {
      expect(b.querySelector('svg')).not.toBeNull();
      expect(text(b).length).toBeGreaterThan(0);
    });
  });

  test('capacity ribbon has an accessible label that explains the minimum tick', async () => {
    const m = await mount('find');
    const card = allById(m.container, 'opportunity-card')[0];
    const cardBar = card.querySelector('[data-testid="capacity-ribbon"] [role="progressbar"]') as HTMLElement;
    expect(cardBar.getAttribute('aria-label')).toMatch(/^Capacity for /);
    expect(cardBar.getAttribute('aria-valuetext')).toMatch(/spaces? left/);
    expect(Number(cardBar.getAttribute('aria-valuenow'))).toBeLessThanOrEqual(Number(cardBar.getAttribute('aria-valuemax')));
    await click(buttonIn(card, 'Show details'));
    const ribbon = (byId(document.body, 'detail-panel') as HTMLElement).querySelector('[data-testid="capacity-ribbon"] [role="progressbar"]') as HTMLElement;
    expect(ribbon.getAttribute('aria-valuetext')).toMatch(/tick marks the minimum of \d+ volunteers/);
  });

  test('narrow logged hours render as stacked rows with the status, date, hours and time type', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: /max-width: 639px/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined })) as unknown as typeof window.matchMedia;
    try {
      const m = await mount('log', { mode: 'fullscreen' });
      const logs = (await (async () => { await waitFor(() => !!byId(m.container, 'logs-card'), 'logs'); return byId(m.container, 'logs-card') as HTMLElement; })());
      expect(logs.querySelector('table')).toBeNull();
      const rows = allById(logs, 'log-row');
      expect(rows.length).toBeGreaterThan(0);
      expect(text(rows[0])).toMatch(/\d+(\.\d+)? h/);
    } finally {
      window.matchMedia = original;
    }
  });

  test('the Hours tab can pull an unlogged activity into the draft without submitting anything', async () => {
    const m = await mount('log', { mode: 'fullscreen' });
    expect(byId(m.container, 'hours-fullscreen')).toBeDefined();
    const row = byId(m.container, 'unlogged-row') as HTMLElement;
    await click(buttonIn(row, 'Use in draft'));
    await waitFor(() => /Saturday food-bank shift/.test(text(byId(m.container, 'log-draft'))), 'draft filled');
    expect(buttonIn(byId(m.container, 'log-draft') as HTMLElement, 'Review hours').disabled).toBe(true);
    expect(text(byId(m.container, 'review-disabled-reason'))).toMatch(/hours|time used/i);
  });
});

async function setValue(el: HTMLInputElement | HTMLSelectElement, value: string): Promise<void> {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = (Object.getOwnPropertyDescriptor(proto, 'value') as PropertyDescriptor).set as (v: string) => void;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
  await settle();
}

describe('phase 4 workflows', () => {
  test('the review shows the facts needed to decide, and a double confirm creates one sign-up', async () => {
    const m = await mount('find');
    await click(buttonIn(cardFor(m.container, 'Community garden day'), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review');
    const review = text(byId(m.container, 'write-flow'));
    expect(review).toMatch(/Demo data/i);
    expect(review).toMatch(/Cancellation/i);
    expect(review).toMatch(/When\s*[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} \u00b7 10:00/);
    expect(review).not.toMatch(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/);
    const confirm = byId(m.container, 'confirm-write') as HTMLElement;
    await act(async () => {
      confirm.click();
      confirm.click();
    });
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(m.fake.calls.filter((c) => /confirmSignUp/.test(JSON.stringify(c))).length).toBe(1);
  });

  test('an activity that fills before confirm shows capacity lost, and the check-again step explains there is no waitlist', async () => {
    const m = await mount('find', { args: { cause: 'food' } });
    await click(buttonIn(cardFor(m.container, 'Evening food-bank sorting'), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review');
    m.fake.fillOpportunity('OPP-02', 3);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') !== 'submitting', 'settled');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/is full.*no waitlist/i);
    expect(status(m.container)).not.toMatch(/Sign-up confirmed/);
  });

  test('stale capacity on an almost-full activity with a waitlist offers the waitlist, and joining needs review and confirm', async () => {
    const m = await mount('find', { args: { focus: 'almostFull' } });
    await click(buttonIn(cardFor(m.container, 'Dog-walking morning'), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review');
    m.fake.fillOpportunity('OPP-05', 1);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => hasButton(m.container, 'Check again'), 'check again offered');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/You can join the waitlist instead/);
    expect(status(m.container)).not.toMatch(/Sign-up confirmed/);
    await click(buttonIn(m.container, 'Check again'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'waitlist review');
    expect(byId(m.container, 'write-flow')?.getAttribute('data-kind')).toBe('joinWaitlist');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/You would be 1 of 1/);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'receipt');
    expect(status(m.container)).toMatch(/Added to the waitlist\. Receipt GT-/);
  });

  test('a service failure keeps the review open, claims no success and the retry works', async () => {
    const m = await mount('find');
    await click(buttonIn(cardFor(m.container, 'Community garden day'), 'Review sign-up'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review', 'review');
    m.fake.failNext('confirmSignUp', 'beforeApply');
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'failed', 'failed');
    expect(byId(m.container, 'receipt')).toBeUndefined();
    await click(buttonIn(byId(m.container, 'write-flow') as HTMLElement, 'Try again'));
    await waitFor(() => byId(m.container, 'write-flow')?.getAttribute('data-step') === 'review' || byId(m.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'retry');
  });

  test('an ineligible activity offers no Review control, only an explanation that asks for nothing sensitive', async () => {
    const m = await mount('find');
    await click(byId(m.container, 'show-more') as HTMLElement);
    const card = cardFor(m.container, 'Youth mentoring drop-in');
    expect(hasButton(card, 'Review sign-up')).toBe(false);
    expect(text(card)).toMatch(/Nothing needs to be uploaded/);
  });

  test('a cancelled sign-up stays cancelled after the surface remounts with the same session', async () => {
    const storage = new MemoryStorage();
    const first = await mount('show', { storage });
    const row = allById(first.container, 'upcoming-row')[0];
    expect(row).toBeDefined();
    const before = allById(first.container, 'upcoming-row').length;
    await click(buttonIn(row, 'Cancel sign-up'));
    await waitFor(() => byId(first.container, 'write-flow')?.getAttribute('data-step') === 'review', 'cancel review');
    await click(byId(first.container, 'confirm-write') as HTMLElement);
    await waitFor(() => byId(first.container, 'write-flow')?.getAttribute('data-step') === 'receipt', 'cancel receipt');
    await first.unmount();
    const second = await mount('show', { storage });
    expect(allById(second.container, 'upcoming-row').length).toBe(before - 1);
  });
});

describe('gate 4 click-through coverage', () => {
  const flowStep = (m: IMount): string | undefined => byId(m.container, 'write-flow')?.getAttribute('data-step') || undefined;
  const openReview = async (m: IMount, title: string, label = 'Review sign-up'): Promise<void> => {
    await click(buttonIn(cardFor(m.container, title), label));
    await waitFor(() => flowStep(m) === 'review', 'review of ' + title);
  };
  const showAll = async (m: IMount): Promise<void> => {
    const more = byId(m.container, 'show-more');
    if (more) await click(more);
  };
  const draftOf = (m: IMount): HTMLElement => byId(m.container, 'log-draft') as HTMLElement;
  const fillLog = async (m: IMount, subject: string, date: string, hours: string, type: 'time-leave' | 'time-personal'): Promise<void> => {
    await setValue(inputOf(draftOf(m), 'log-subject'), subject);
    await setValue(inputOf(draftOf(m), 'log-date'), date);
    await setValue(inputOf(draftOf(m), 'log-hours'), hours);
    await click(inputOf(draftOf(m), type));
  };
  const writes = (m: IMount, name: string): number => m.fake.calls.filter((c) => c === name).length;

  test('a virtual overlap warns, keeps Confirm disabled with a reason until acknowledged, then signs up', async () => {
    const m = await mount('find');
    await showAll(m);
    await openReview(m, 'Digital-skills coaching (online)');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/Check before you confirm/);
    const confirm = byId(m.container, 'confirm-write') as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    expect(text(byId(m.container, 'confirm-disabled-reason'))).toMatch(/Tick the box/);
    await click(confirm);
    expect(writes(m, 'confirmSignUp')).toBe(0);
    await click(byId(m.container, 'write-flow')?.querySelector('input[type="checkbox"]') as HTMLElement);
    expect((byId(m.container, 'confirm-write') as HTMLButtonElement).disabled).toBe(false);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => flowStep(m) === 'receipt', 'receipt');
    expect(writes(m, 'confirmSignUp')).toBe(1);
    expect(status(m.container)).toMatch(/Sign-up confirmed\. Receipt GT-/);
  });

  test('a duplicate sign-up made elsewhere is refused at confirm, nothing second is written and no success is claimed', async () => {
    const m = await mount('find');
    await openReview(m, 'Community garden day');
    await act(async () => {
      await m.fake.confirmSignUp({ opportunityId: 'OPP-09', idempotencyKey: 'elsewhere-1' });
    });
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => flowStep(m) !== 'submitting' && flowStep(m) !== 'review', 'refusal');
    expect(byId(m.container, 'receipt')).toBeUndefined();
    expect(text(byId(m.container, 'write-flow'))).toMatch(/already signed up/i);
    expect(text(byId(m.container, 'write-flow'))).not.toMatch(/didn.t go through/);
    expect(text(byId(m.container, 'write-flow'))).toMatch(/You.re already signed up/);
    expect(status(m.container)).not.toMatch(/Sign-up confirmed/);
  });

  test('stale capacity: Check again re-evaluates, nothing is booked and the explanation stays visible', async () => {
    const m = await mount('find', { args: { cause: 'food' } });
    await openReview(m, 'Evening food-bank sorting');
    m.fake.fillOpportunity('OPP-02', 3);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => hasButton(m.container, 'Check again'), 'check again offered');
    expect(text(byId(m.container, 'write-flow'))).toMatch(/is full, so you were not signed up\. It has no waitlist/);
    await click(buttonIn(m.container, 'Check again'));
    await waitFor(() => flowStep(m) === 'blocked' || flowStep(m) === 'review', 'rechecked');
    expect(flowStep(m)).toBe('blocked');
    expect(byId(m.container, 'confirm-write')).toBeUndefined();
    expect(text(byId(m.container, 'write-flow'))).toMatch(/full/i);
    await click(buttonIn(m.container, 'Close'));
    await waitFor(() => !byId(m.container, 'write-flow'), 'closed');
    expect(status(m.container)).toBeTruthy();
  });

  test('normal cancellation: review has no late wording, Confirm records a release receipt', async () => {
    const m = await mount('show');
    const rows = allById(m.container, 'upcoming-row');
    const row = rows.filter((r) => /Shoreline clean-up/.test(text(r)))[0];
    expect(row).toBeDefined();
    await click(buttonIn(row, 'Cancel sign-up'));
    await waitFor(() => flowStep(m) === 'review', 'cancel review');
    expect(text(byId(m.container, 'write-flow'))).not.toMatch(/Late cancellation/);
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => flowStep(m) === 'receipt', 'receipt');
    expect(text(byId(m.container, 'receipt'))).toMatch(/Receipt GT-/);
    expect(text(byId(m.container, 'write-flow'))).toMatch(/released/i);
    expect(text(byId(m.container, 'write-flow'))).not.toMatch(/late cancellation/i);
  });

  test('every summary published during a sign-up review, receipt and log submission is bounded and free of private fields', async () => {
    const m = await mount('find');
    await openReview(m, 'Community garden day');
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => flowStep(m) === 'receipt', 'receipt');
    const l = await mount('log');
    await fillLog(l, 'charity:CH-02', '2026-03-09', '2', 'time-personal');
    await click(buttonIn(draftOf(l), 'Review hours'));
    await click(byId(l.container, 'confirm-hours') as HTMLElement);
    await waitFor(() => !!byId(l.container, 'receipt'), 'log receipt');
    const all = m.publish.mock.calls.concat(l.publish.mock.calls).map(([s]) => s);
    expect(all.some((s) => /GiveTime receipt/.test(s))).toBe(true);
    all.forEach((s) => {
      expect(utf8(s)).toBeLessThanOrEqual(MODEL_CONTEXT_BUDGET_BYTES);
      expect(s).not.toMatch(/@|https?:|verifier|DBS|payroll|payslip|meeting point/i);
    });
  });

  test('the organiser-cancelled activity cannot be chosen to log against and says why', async () => {
    const m = await mount('log');
    const option = Array.prototype.slice
      .call(draftOf(m).querySelectorAll('option'))
      .filter((o: HTMLOptionElement) => o.value === 'HIST-02')[0] as HTMLOptionElement;
    expect(option).toBeDefined();
    expect(option.disabled).toBe(true);
    expect(text(option)).toMatch(/cancelled by the organiser/);
    expect(writes(m, 'submitHours')).toBe(0);
  });

  test('log validation: 17 h, 0.3 h, a future date, a duplicate and over-allowance leave each show a reason and block review', async () => {
    const m = await mount('log');
    const cases: Array<[string, string, string, 'time-leave' | 'time-personal', RegExp]> = [
      ['charity:CH-02', '2026-03-09', '17', 'time-personal', /Hours must be between/],
      ['charity:CH-02', '2026-03-09', '0.3', 'time-personal', /Hours must be between/],
      ['charity:CH-02', '2026-03-11', '2', 'time-personal', /future date/],
      ['charity:CH-05', '2026-02-18', '2', 'time-personal', /already logged these hours/],
      ['charity:CH-02', '2026-03-09', '10', 'time-leave', /allowance|leave/i]
    ];
    for (const [subject, date, hours, type, expected] of cases) {
      await fillLog(m, subject, date, hours, type);
      await waitFor(() => !!byId(draftOf(m), 'draft-issues'), 'issues for ' + hours + 'h ' + date);
      expect(text(byId(draftOf(m), 'draft-issues'))).toMatch(expected);
      expect(buttonIn(draftOf(m), 'Review hours').disabled).toBe(true);
    }
    expect(writes(m, 'submitHours')).toBe(0);
  });

  test('a needs-information entry is corrected, reviewed, confirmed and receipted as one resubmission', async () => {
    const m = await mount('log');
    await click(byId(byId(m.container, 'fixable-row') as HTMLElement, 'resubmit-draft') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'correcting-note'), 'correcting');
    await setValue(inputOf(draftOf(m), 'log-hours'), '2.5');
    await waitFor(() => !buttonIn(draftOf(m), 'Review hours').disabled, 'review enabled');
    await click(buttonIn(draftOf(m), 'Review hours'));
    await waitFor(() => !!byId(m.container, 'log-review'), 'review');
    await click(byId(m.container, 'confirm-hours') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'receipt'), 'receipt');
    expect(text(byId(m.container, 'receipt'))).toMatch(/pending/i);
    expect(writes(m, 'submitHours')).toBe(1);
  });

  test('fullscreen: a log is reviewed, confirmed and survives a remount with the same session, exactly once', async () => {
    const storage = new MemoryStorage();
    const m = await mount('log', { mode: 'fullscreen', storage });
    const rowsBefore = allById(byId(m.container, 'logs-card') as HTMLElement, 'log-row').length;
    await fillLog(m, 'charity:CH-02', '2026-03-09', '2', 'time-personal');
    await click(buttonIn(draftOf(m), 'Review hours'));
    await waitFor(() => !!byId(m.container, 'log-review'), 'review');
    await click(byId(m.container, 'confirm-hours') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'receipt'), 'receipt');
    await m.unmount();
    const again = await mount('log', { mode: 'fullscreen', storage });
    expect(allById(byId(again.container, 'logs-card') as HTMLElement, 'log-row').length).toBe(rowsBefore + 1);
    expect(byId(again.container, 'receipt')).toBeUndefined();
  });

  test('an acknowledged organiser notice stays acknowledged after a remount', async () => {
    const storage = new MemoryStorage();
    const first = await mount('show', { storage });
    const before = allById(first.container, 'user-notice').length;
    await click(buttonIn(first.container, 'Acknowledge'));
    await waitFor(() => allById(first.container, 'user-notice').length === before - 1, 'one fewer notice');
    await first.unmount();
    const second = await mount('show', { storage });
    expect(allById(second.container, 'user-notice').length).toBe(before - 1);
  });

  test('fullscreen: leave-waitlist and Reset demo give visible feedback and restore the seed', async () => {
    const m = await mount('show', { mode: 'fullscreen' });
    const tabs = Array.prototype.slice.call(m.container.querySelectorAll('[role="tab"]')) as HTMLElement[];
    await click(tabs.filter((t) => /My volunteering/.test(text(t)))[0]);
    const row = byId(m.container, 'waitlist-row') as HTMLElement;
    expect(row).toBeDefined();
    await click(buttonIn(row, 'Leave waitlist'));
    await waitFor(() => flowStep(m) === 'review', 'review');
    await click(buttonIn(m.container, 'Back'));
    await waitFor(() => !byId(m.container, 'write-flow'), 'closed');
    expect(status(m.container)).toMatch(/no changes|unchanged/i);
    await click(buttonIn(byId(m.container, 'waitlist-row') as HTMLElement, 'Leave waitlist'));
    await waitFor(() => flowStep(m) === 'review', 'review again');
    await click(byId(m.container, 'confirm-write') as HTMLElement);
    await waitFor(() => flowStep(m) === 'receipt', 'receipt');
    await click(buttonIn(m.container, 'Done'));
    await waitFor(() => !byId(m.container, 'waitlist-row'), 'waitlist row gone');
    await click(buttonIn(m.container, 'Reset demo'));
    await waitFor(() => !!byId(m.container, 'waitlist-row'), 'seed restored');
    expect(status(m.container)).toMatch(/reset|cleared/i);
  });
});

describe('log-hours workflow', () => {
  const fill = async (m: IMount, hours: string): Promise<void> => {
    const draft = byId(m.container, 'log-draft') as HTMLElement;
    await setValue(inputOf(draft, 'log-subject'), 'charity:CH-02');
    await setValue(inputOf(draft, 'log-date'), '2026-03-09');
    await setValue(inputOf(draft, 'log-hours'), hours);
    await click(inputOf(draft, 'time-personal'));
  };

  test('invalid hours are explained, review stays disabled and nothing is submitted', async () => {
    const m = await mount('log');
    const draft = byId(m.container, 'log-draft') as HTMLElement;
    await setValue(inputOf(draft, 'log-subject'), 'charity:CH-02');
    await setValue(inputOf(draft, 'log-hours'), '17');
    await click(inputOf(draft, 'time-personal'));
    expect(buttonIn(draft, 'Review hours').disabled).toBe(true);
    expect(text(byId(draft, 'draft-issues'))).toMatch(/0\.5|16/);
    expect(m.fake.calls.filter((c) => /submitHours/.test(JSON.stringify(c))).length).toBe(0);
  });

  test('review, explicit confirm and a pending receipt that reserves allowance without verifying it', async () => {
    const m = await mount('log');
    await fill(m, '2');
    const draft = byId(m.container, 'log-draft') as HTMLElement;
    await click(buttonIn(draft, 'Review hours'));
    await waitFor(() => !!byId(m.container, 'log-review'), 'review');
    await click(buttonIn(m.container, 'Back to edit'));
    expect(status(m.container)).toMatch(/nothing was submitted|back/i);
    await click(buttonIn(byId(m.container, 'log-draft') as HTMLElement, 'Review hours'));
    await click(byId(m.container, 'confirm-hours') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'receipt'), 'receipt');
    expect(text(byId(m.container, 'receipt'))).toMatch(/pending/i);
    expect(m.publish.mock.calls.every(([s]) => utf8(s) <= MODEL_CONTEXT_BUDGET_BYTES)).toBe(true);
  });

  test('a failed submit keeps the draft and a retry succeeds once', async () => {
    const m = await mount('log');
    await fill(m, '2');
    await click(buttonIn(byId(m.container, 'log-draft') as HTMLElement, 'Review hours'));
    m.fake.failNext('submitHours', 'beforeApply');
    await click(byId(m.container, 'confirm-hours') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'log-failure'), 'failure');
    expect(byId(m.container, 'receipt')).toBeUndefined();
    await click(buttonIn(byId(m.container, 'log-draft') as HTMLElement, 'Try again'));
    await waitFor(() => !!byId(m.container, 'receipt'), 'receipt after retry');
  });

  test('a needs-information entry can be corrected and resubmitted from the draft inline', async () => {
    const m = await mount('log');
    const fixable = byId(m.container, 'fixable-row') as HTMLElement;
    await click(byId(fixable, 'resubmit-draft') as HTMLElement);
    await waitFor(() => !!byId(m.container, 'correcting-note'), 'correcting');
    expect(text(byId(m.container, 'correcting-note'))).toBeTruthy();
  });
});
