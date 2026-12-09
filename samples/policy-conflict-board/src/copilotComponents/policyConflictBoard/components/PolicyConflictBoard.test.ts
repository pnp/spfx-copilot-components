/* eslint-disable @typescript-eslint/no-explicit-any */
jest.mock('@microsoft/sp-http', () => ({ SPHttpClient: { configurations: { v1: {} } } }), { virtual: true });
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import PolicyConflictBoard from './PolicyConflictBoard';
import { MockConflictDataService } from '../services/MockConflictDataService';
import type { IConflictDataService } from '../services/IConflictDataService';
import type { IPolicyConflictBoardProps } from './IPolicyConflictBoardProps';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).ResizeObserver = class { public observe(): void { /* */ } public unobserve(): void { /* */ } public disconnect(): void { /* */ } };
const strings: any = {};
(globalThis as any).define = (_: any, f: () => any) => Object.assign(strings, f());
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('../../../../src/copilotComponents/policyConflictBoard/loc/en-us.js');

let root: Root; let host: HTMLDivElement;
const followUps: string[] = [];
const modes: string[] = [];
const props = (o: Partial<IPolicyConflictBoardProps> & { mode?: string } = {}): IPolicyConflictBoardProps => ({
  dataService: new MockConflictDataService(),
  hostContext: { displayMode: o.mode || 'inline', theme: 'light' } as any,
  onRequestDisplayMode: async (m) => { modes.push(String(m)); },
  onSendFollowUp: async (m) => { followUps.push(m); return true; },
  targetDocument: document,
  strings,
  ...o
});
const render = async (p: IPolicyConflictBoardProps): Promise<void> => {
  await act(async () => { root.render(React.createElement(PolicyConflictBoard, p)); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
};
const text = (): string => host.textContent || '';
const click = async (label: string): Promise<void> => {
  const b = Array.from(host.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === label || (x.textContent || '').indexOf(label) === 0);
  if (!b) throw new Error(`no button ${label}`);
  await act(async () => { b.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
};

beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); followUps.length = 0; modes.length = 0; });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('Policy Conflict Board inline', () => {
  it('default shows the top High conflict and sample notice', async () => {
    await render(props());
    expect(text()).toContain(`${strings.TopConflictLabel}: Domestic meal allowance`);
    expect(text()).toContain(strings.SampleNotice);
  });
  it('severity Low -> no matches', async () => {
    await render(props({ severity: 'Low' }));
    expect(text()).toContain(strings.NoMatchesLabel);
  });
  it('topic + document -> no matches', async () => {
    await render(props({ topic: 'expense', document: 'Employee Handbook' }));
    expect(text()).toContain(strings.NoMatchesLabel);
  });
  it('topic only shows the matching topic', async () => {
    await render(props({ topic: 'expense' }));
    expect(text()).toContain(`${strings.TopConflictLabel}: Expense claim deadline`);
  });
  it('lowercase severity from Copilot', async () => {
    await render(props({ severity: 'medium' }));
    expect(text()).toContain(`${strings.TopConflictLabel}: Booking channel`);
  });
  it('full screen shows removable topic and document filters', async () => {
    await render(props({ mode: 'fullscreen', topic: 'expense', document: 'Employee Handbook' }));
    expect(text()).toContain(strings.NoMatchesLabel);
    await click(`${strings.DocumentFilterLabel}: Employee Handbook`);
    expect(text()).toContain('Expense claim deadline');
  });
  it('Review button requests fullscreen', async () => {
    await render(props());
    await click(strings.ReviewAllLabel);
    expect(modes).toEqual(['fullscreen']);
  });
  it('load failure shows error bar', async () => {
    const failing: IConflictDataService = { sourceLabel: 'x', isLive: true, getReport: () => Promise.reject(new Error('boom 403')), getActions: async () => [], saveDecision: () => Promise.reject(new Error('n')) };
    await render(props({ dataService: failing }));
    expect(text()).toContain(strings.ErrorTitle);
    expect(text()).toContain('boom 403');
  });
  it('empty report -> no conflicts label', async () => {
    const empty: IConflictDataService = { sourceLabel: 'x', isLive: true, getReport: async () => ({ library: 'L', generated: 'not-a-date', documentsRead: 2, documentsSkipped: 0, rulesExtracted: 0, consistentTopics: 0, conflicts: [] } as any), getActions: async () => [], saveDecision: () => Promise.reject(new Error('n')) };
    await render(props({ dataService: empty }));
    expect(text()).toContain(strings.NoConflictsLabel);
    expect(text()).not.toContain('Invalid Date');
  });
  it('new props from host (same instance) are applied', async () => {
    await render(props());
    await render(props({ severity: 'Low' }));
    expect(text()).toContain(strings.NoMatchesLabel);
  });
});

describe('Policy Conflict Board full screen', () => {
  it('decide A saves, shows task, resolved count and history', async () => {
    const svc = new MockConflictDataService();
    await render(props({ mode: 'fullscreen', dataService: svc }));
    await click(strings.DecisionAButton);
    expect(text()).toContain(strings.SampleSavedLabel);
    expect(await svc.getActions()).toHaveLength(1);
    expect(text()).toContain('A is correct');
  });
  it('hide resolved removes decided conflict from list', async () => {
    await render(props({ mode: 'fullscreen' }));
    const before = host.querySelectorAll('button').length;
    await click(strings.DecisionAButton);
    const sw = host.querySelector('input[role="switch"]') as HTMLInputElement;
    await act(async () => { sw.click(); });
    expect(host.querySelectorAll('button').length).toBe(before - 1);
  });
  it('summarize sends every topic', async () => {
    await render(props({ mode: 'fullscreen' }));
    await click(strings.SummarizeLabel);
    expect(followUps[0]).toContain('Expense claim deadline');
    expect(followUps[0]).toContain('undecided');
  });
  it('draft owner update names the outdated document after a decision', async () => {
    await render(props({ mode: 'fullscreen' }));
    await click(strings.DecisionAButton);
    await click(strings.DraftUpdateLabel);
    expect(followUps[0]).toMatch(/A is correct/);
  });
  it('save error shows message and re-enables buttons', async () => {
    const svc = new MockConflictDataService();
    svc.saveDecision = () => Promise.reject(new Error('Could not save the decision. (403)'));
    await render(props({ mode: 'fullscreen', dataService: svc }));
    await click(strings.DecisionBButton);
    expect(text()).toContain('(403)');
    const btn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === strings.DecisionBButton)!;
    expect(btn.disabled).toBe(false);
  });
  it('decisions survive switching inline -> fullscreen', async () => {
    const svc = new MockConflictDataService();
    await render(props({ mode: 'fullscreen', dataService: svc }));
    await click(strings.DecisionAButton);
    await render(props({ mode: 'inline', dataService: svc }));
    expect(text()).toContain(`4${strings.UnresolvedLabel}1${strings.ResolvedLabel}`);
  });
  it('dark theme renders', async () => {
    await render({ ...props({ mode: 'fullscreen' }), hostContext: { displayMode: 'fullscreen', theme: 'dark' } as any });
    expect(text()).toContain(strings.Title);
  });
});
