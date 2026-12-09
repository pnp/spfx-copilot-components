jest.mock('@microsoft/sp-http', () => ({ SPHttpClient: { configurations: { v1: {} } } }), { virtual: true });
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-function-return-type */
import { getMockConflictReport } from '../data/mockConflictReport';
import type { IConflictReport } from '../models/IPolicyConflict';
import { createConflictDataService } from './createConflictDataService';
import { MockConflictDataService } from './MockConflictDataService';
import { normalizeReport } from './normalizeReport';
import { filterConflicts } from '../components/conflictFilters';
import { SharePointConflictDataService } from './SharePointConflictDataService';

const conflicts = getMockConflictReport().conflicts;

describe('normalizeReport', () => {
  const side = (document: string): any => ({ document, location: 'L', quote: 'Q' });
  const report = (entries: unknown[]): IConflictReport => ({ ...getMockConflictReport(), conflicts: entries as never });

  it('drops entries without two documents', () => {
    const result = normalizeReport(report([
      { id: 'ok', topic: 'Ok', severity: 'High', a: side('D1'), b: side('D2') },
      { id: 'one-side', topic: 'One side', severity: 'High', a: side('D1') },
      { id: 'blank', topic: 'Blank', severity: 'High', a: side('D1'), b: side('  ') },
      null
    ]));
    expect(result.conflicts.map((c) => c.id)).toEqual(['ok']);
  });

  it('fixes severity casing and defaults unknown values to Medium', () => {
    const result = normalizeReport(report([
      { id: 'a', topic: 'A', severity: 'high', a: side('D1'), b: side('D2') },
      { id: 'b', topic: 'B', severity: 'critical', a: side('D1'), b: side('D2') }
    ]));
    expect(result.conflicts.map((c) => c.severity)).toEqual(['High', 'Medium']);
  });

  it('gives repeated ids a suffix and keeps the first unchanged', () => {
    const result = normalizeReport(report([
      { id: 'travel', topic: 'Travel', severity: 'High', a: side('D1'), b: side('D2') },
      { id: 'travel', topic: 'Travel', severity: 'High', a: side('D3'), b: side('D4') },
      { topic: 'No id here', severity: 'Low', a: side('D1'), b: side('D2') }
    ]));
    expect(result.conflicts.map((c) => c.id)).toEqual(['travel', 'travel-2', 'no-id-here']);
  });

  it('never gives a generated id that another entry already uses', () => {
    const ids = (input: string[]): string[] =>
      normalizeReport(report(input.map((id) => ({ id, topic: 'Travel', severity: 'High', a: side('D1'), b: side('D2') })))).conflicts.map((c) => c.id);
    expect(ids(['travel', 'travel', 'travel-2'])).toEqual(['travel', 'travel-3', 'travel-2']);
    expect(ids(['travel-2', 'travel', 'travel'])).toEqual(['travel-2', 'travel', 'travel-3']);
    expect(ids(['travel', 'travel-2', 'travel-3', 'travel', 'travel'])).toEqual(['travel', 'travel-2', 'travel-3', 'travel-4', 'travel-5']);
    expect(ids(['a', 'a-2', 'a-2', 'a'])).toEqual(['a', 'a-2', 'a-2-2', 'a-3']);
    const withGenerated = normalizeReport(report([
      { topic: 'Travel', severity: 'High', a: side('D1'), b: side('D2') },
      { id: 'travel', topic: 'Travel', severity: 'High', a: side('D3'), b: side('D4') }
    ])).conflicts.map((c) => c.id);
    expect(withGenerated).toEqual(['travel-2', 'travel']);
    for (const input of [['travel', 'travel', 'travel-2'], ['x', 'x', 'x', 'x-2', 'x-3', 'x-2']]) {
      expect(new Set(ids(input)).size).toBe(input.length);
    }
  });

  it('keeps decisions separate for conflicts whose ids collided', () => {
    const result = normalizeReport(report(['travel', 'travel', 'travel-2'].map((id) => ({ id, topic: 'Travel', severity: 'High', a: side('D1'), b: side('D2') }))));
    const decided = [{ conflictId: 'travel-2', topic: 'Travel', decision: 'A is correct' as const, status: 'Open' as const }];
    expect(filterConflicts(result.conflicts, decided, { showResolved: false })).toHaveLength(2);
  });

  it('fills missing text so filters and the UI never see undefined', () => {
    const [c] = normalizeReport(report([{ id: 'x', severity: 'Low', a: { document: 'D1' }, b: { document: 'D2' } }])).conflicts;
    expect(c.topic).toBe('D1 / D2');
    expect(c.a.quote).toBe('');
    expect(c.newer).toBe('Unknown');
    expect(c.finding).toBe('Conflict');
  });

  it('leaves the sample report unchanged', () => {
    expect(normalizeReport(getMockConflictReport()).conflicts).toEqual(conflicts);
  });
});

describe('Mock data service', () => {
  it('mock service keeps decisions in order and returns copies', async () => {
    const s = new MockConflictDataService();
    const r = await s.getReport();
    await s.saveDecision(r.conflicts[0], 'Intended difference', '');
    const a = await s.getActions();
    a.pop();
    expect(await s.getActions()).toHaveLength(1);
    expect((await s.getActions())[0].status).toBe('Done');
  });
});

// ---- fake SPHttpClient ----
type Route = (url: string, opts?: any) => { status: number; body?: any };
const fakeClient = (route: Route, log: string[]) => {
  const respond = (url: string, opts?: any) => {
    log.push(`${opts && opts.body ? 'POST' : 'GET'} ${url}`);
    const r = route(url, opts);
    return Promise.resolve({
      ok: r.status >= 200 && r.status < 300, status: r.status,
      json: () => Promise.resolve(r.body), text: () => Promise.resolve(JSON.stringify(r.body || ''))
    });
  };
  return { get: respond, post: respond } as any;
};

describe('Data service factory', () => {
  const opts = (o: any) => ({ fallbackSiteUrl: 'https://t.sharepoint.com/sites/Policy', spHttpClient: fakeClient(() => ({ status: 200 }), []), ...o });
  it.each([[undefined, true], [true, true], [false, false], ['false', false], ['FALSE', false], [' false ', false], ['true', true], ['no', true], ['0', true]])(
    'useMock %p -> mock %p', (v, mock) => {
      expect(createConflictDataService(opts({ useMock: v })) instanceof MockConflictDataService).toBe(mock);
    });
  it('relative reportPath resolves under the site', async () => {
    const log: string[] = [];
    const s = createConflictDataService(opts({ useMock: false, reportPath: 'Shared Documents/Policy Conflict Reports/r.json',
      spHttpClient: fakeClient(() => ({ status: 200, body: { conflicts: [] } }), log) }));
    await s.getReport();
    expect(log[0]).toContain("decodedurl='/sites/Policy/Shared Documents/Policy Conflict Reports/r.json'");
  });
  it('siteUrl with trailing slash and library with apostrophe', async () => {
    const log: string[] = [];
    const s = createConflictDataService(opts({ useMock: false, siteUrl: 'https://t.sharepoint.com/sites/Other/', libraryPath: "/Bob's Docs/",
      spHttpClient: fakeClient((u) => u.indexOf('/Files') !== -1 ? { status: 200, body: { value: [] } } : { status: 200 }, log) }));
    await expect(s.getReport()).rejects.toThrow(/No JSON report/);
    expect(log[0]).toContain("https://t.sharepoint.com/sites/Other/_api");
    expect(log[0]).toContain("/sites/Other/Bob''s Docs/Policy Conflict Reports");
  });
  it('root site url', async () => {
    const log: string[] = [];
    const s = createConflictDataService(opts({ useMock: false, siteUrl: 'https://t.sharepoint.com',
      spHttpClient: fakeClient(() => ({ status: 200, body: { value: [] } }), log) }));
    await expect(s.getReport()).rejects.toThrow();
    expect(log[0]).toContain("decodedurl='/Shared Documents/Policy Conflict Reports'");
  });
});

describe('SharePoint data service', () => {
  const make = (route: Route, log: string[] = []) => new SharePointConflictDataService(fakeClient(route, log), 'https://t/sites/P', '/sites/P/Shared Documents/Policy Conflict Reports');
  it('picks newest .json and ignores html', async () => {
    const log: string[] = [];
    const s = make((u) => u.indexOf('/Files') !== -1
      ? { status: 200, body: { value: [{ Name: 'r2.html', ServerRelativeUrl: '/x/r2.html' }, { Name: 'r2.JSON', ServerRelativeUrl: '/x/r2.JSON' }, { Name: 'r1.json', ServerRelativeUrl: '/x/r1.json' }] } }
      : { status: 200, body: { conflicts: [] } }, log);
    await s.getReport();
    expect(log[1]).toContain('/x/r2.JSON');
  });
  it('report without conflicts array is rejected', async () => {
    const s = new SharePointConflictDataService(fakeClient(() => ({ status: 200, body: {} }), []), 'https://t', '/f', '/f/r.json');
    await expect(s.getReport()).rejects.toThrow(/not a Policy Conflict Finder/);
  });
  it('missing actions list -> empty', async () => {
    expect(await make(() => ({ status: 404 })).getActions()).toEqual([]);
  });
  it('first decision creates the list, all 6 columns, then the item', async () => {
    const log: string[] = [];
    let created = false;
    const s = make((u, o) => {
      if (/\?\$select=Id$/.test(u)) return { status: created ? 200 : 404 };
      if (/_api\/web\/lists$/.test(u)) { created = true; return { status: 201 }; }
      if (u.indexOf('createfieldasxml') !== -1) return { status: 201 };
      return { status: 201, body: { Id: 7, Created: '2026-12-09T00:00:00Z' } };
    }, log);
    const c = conflicts[0];
    const a = await s.saveDecision(c, 'A is correct', 'note');
    expect(log.filter((l) => l.indexOf('createfieldasxml') !== -1)).toHaveLength(6);
    expect(a.outdatedDocument).toBe(c.b.document);
    expect(a.status).toBe('Open');
  });
  it('permission error on list check surfaces a clear message', async () => {
    const s = make((u) => /\?\$select=Id$/.test(u) ? { status: 403 } : { status: 403, body: 'Access denied' });
    await expect(s.saveDecision(conflicts[0], 'A is correct', '')).rejects.toThrow(/Could not create the Policy Conflict Actions list. \(403\)/);
  });
  it('actions map author and default status', async () => {
    const s = make(() => ({ status: 200, body: { value: [{ Id: 1, ConflictId: 'a', Topic: 't', Decision: 'Intended difference', Created: 'c', Author: { Title: 'Pat' } }] } }));
    const [a] = await s.getActions();
    expect(a.createdBy).toBe('Pat');
    expect(a.status).toBe('Open');
  });
});
