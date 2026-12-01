const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const Module = require('node:module');
const path = require('node:path');
const source = buildSync({ stdin: { contents: "export * from './src/hosts/fields'; export * from './src/hosts/toolSchema'; export * from './src/hosts/bridge'; export * from './src/hosts/sizing'", resolveDir: path.resolve(__dirname,'..') },
  platform: 'node', bundle: true, format: 'cjs', write: false });
const suite = new Module(__filename);
suite._compile(source.outputFiles[0].text, __filename);
const { normalizeInputs, toolSchema, snapshot, BridgeQueue, watchSize } = suite.exports;
const catalog = require('../config/hub-catalog.json');

test('every advertised field produces a described optional portable schema', () => {
  for (const { id, fields } of catalog) {
    const schema = toolSchema(id, fields);
    assert.equal(schema.$schema, 'http://json-schema.org/draft-07/schema#');
    assert.deepEqual(Object.keys(schema.properties), fields);
    assert.equal(schema.required, undefined);
    assert.equal(schema.additionalProperties, false);
    for (const field of Object.values(schema.properties)) assert(field.description && field.type);
    assert.deepEqual(normalizeInputs(id, fields, {}), { ok: true, inputs: {} });
  }
});
test('scope preserves exact unknown IDs; invalid authority, dates, types and bounds are not defaults', () => {
  const parse = (id, data) => normalizeInputs(id, catalog.find(c => c.id === id).fields, data);
  assert.deepEqual(parse(9, { marketId: 'Germany', period: 'this quarter', channel: 'Partner' }).inputs, { marketId: 'DE', period: 'current-quarter', channel: 'partner' });
  assert.equal(parse(23, { ticketId: 'IT-9999' }).inputs.ticketId, 'IT-9999');
  assert.deepEqual(parse(15,{leaveType:'Sick'}).inputs,{leaveType:'sick'});
  for (const [id, input] of [[22, { deviceId: '' }], [25, { confirmed: true }], [4, { capacity: 25 }], [4, { durationMinutes: 17 }], [4, { accessible: 'false' }], [4, { date: '2028-02-31' }], [15, { startDate: '2027-01-08', endDate: '2027-01-03' }]]) assert.equal(parse(id, input).ok, false);
});
test('the 30 rehearsal invocations conform to the real host input contracts', () => {
  for (const {id, inputs} of require('../review/routing-cases.json')) {
    const row = catalog.find(c => c.id === id);
    assert.deepEqual(normalizeInputs(id, row.fields, inputs), { ok: true, inputs }, row.tool);
  }
});
test('privacy, exact count denominator, semantic dedupe and click ordering', async () => {
  const seen = []; const port = { publish: async v => seen.push(['context', v]), send: async text => { seen.push(['send', text]); return {}; } };
  const q = new BridgeQueue(port);
  const a = snapshot({ entry: 9, stage: 'information', filters: { channel: 'partner', marketId: 'DE', query: 'secret' }, evidence: { numerator: 8, denominator: 60, unit: 'leads' } }, 'inline');
  const b = snapshot({ entry: 9, stage: 'information', evidence: { numerator: 12, denominator: 40, unit: 'leads' } }, 'full');
  await q.passive(a); await q.passive(a); assert.equal(seen.length, 1);
  await Promise.all([q.discuss(a, 'secret'), q.passive(b), q.discuss(b, 'secret')]);
  assert.deepEqual(seen.map(x => x[0]), ['context', 'context', 'send', 'context']);
  assert.match(a.content[0].text, /8 of 60 leads/); assert.doesNotMatch(JSON.stringify(seen), /secret/);
  assert.doesNotMatch(JSON.stringify(snapshot({ entry: 12, stage: 'information', filters: { payPeriod: 'Private £4000' }, receipt: 'SECRET' }, 'full')), /Private|4000|SECRET/);
  assert.doesNotMatch(JSON.stringify(snapshot({entry:15,stage:'review',filters:{leaveType:'sick',startDate:'2026-11-30',note:'Private handoff'}},'inline')),/sick|2026-11-30|Private handoff/);
});
test('publication failure never sends; rejected vs unknown delivery and receipt scoping remain distinct', async () => {
  let sends = 0;
  const cut = snapshot({ entry: 22, stage: 'receipt', receipt: 'IT-2048' }, 'inline');
  const q = new BridgeQueue({ publish: async () => { throw Error('offline'); }, send: async () => { sends++; return {}; } });
  assert.equal(await q.discuss(cut, 'track-ticket'), 'not-published'); assert.equal(sends, 0);
  let unknown = false;
  const r = new BridgeQueue({ publish: async () => {}, send: async message => { assert.match(message, /TrackMyITTicket.*IT-2048/); if (unknown) throw Error(); return { isError: true }; } });
  assert.equal(await r.discuss(cut,'track-ticket'), 'rejected'); unknown = true;
  assert.equal(await r.discuss(cut,'track-ticket'), 'unknown'); r.dispose(); assert.equal(await r.discuss(cut,'track-ticket'), 'busy');
});
test('selected support flow and forecast keep their units, populations and privacy boundaries', () => {
  const cut = {priorUsd:5800000,currentUsd:5400000,movementUsd:-500000,priorCut:'2026-11-19',currentCut:'2026-11-26',privateText:'never serialize'};
  const forecast = snapshot({entry:7,stage:'selection',forecast:cut},'full').structuredContent.forecast;
  assert.equal(forecast.selectedDriverMovement,-500000);assert.equal(forecast.unit,'USD');assert(!('privateText' in forecast));
  assert.equal(snapshot({entry:12,stage:'information',forecast:cut},'inline').structuredContent.forecast,undefined);
  const e={numerator:6,denominator:24,sourceTotal:8,unit:'requests',selected:'procurement:Awaiting'};
  const flow=snapshot({entry:27,stage:'selection',evidence:e},'inline').structuredContent.evidence;
  assert.equal(flow.denominator,24);assert.equal(flow.sourceDenominator,8);
  assert.equal(snapshot({entry:27,stage:'denied',evidence:e},'full').structuredContent.evidence,undefined);
});
test('full-screen resize echoes settle; content commits still report and a transport failure waits for explicit retry', async () => {
  const frames = new Map(), timers = new Map(), measured = []; let tick = 0, failure = 0, height = 220, mutate, resize, finish;
  class MO { constructor(cb) { mutate = cb; } observe() {} disconnect() {} }
  const win = { parent: {}, innerWidth: 390, innerHeight: 160, MutationObserver: MO, requestAnimationFrame: cb => { frames.set(++tick, cb); return tick; }, cancelAnimationFrame: i => frames.delete(i),
    setTimeout: cb=>{timers.set(++tick,cb);return tick;}, clearTimeout:i=>timers.delete(i), addEventListener(type, cb) { if (type === 'resize') resize = cb; }, removeEventListener() {} };
  const el = { ownerDocument: { defaultView: win }, querySelector() { return null; }, getBoundingClientRect: () => ({ width: 375, height }), scrollWidth: 410, get scrollHeight() { return height; }, addEventListener() {}, removeEventListener() {} };
  const observer = watchSize(el, (w, h) => { measured.push([w,h]); return new Promise(resolve=>{finish=resolve;}); }, () => { failure++; });
  const flush = async () => { for (const [n, cb] of [...frames]) { frames.delete(n); cb(); } await Promise.resolve(); };
  const stable = async () => { await flush(); for(const [n,cb] of [...timers]){timers.delete(n);cb();} await flush(); };
  const settle = async ok => { finish(ok); await Promise.resolve(); await stable(); };
  const commit = () => mutate([{type:'childList'}]);
  observer.configure('full');await stable();
  for(let i=0;i<20;i++){resize();await flush();}
  await settle(true);
  for(let i=0;i<20;i++){resize();await flush();}
  assert.deepEqual(measured,[[390,220]],'A scrollbar, overflowing child or host height echo must not renegotiate frame width or repeat the request');
  height=330;commit();commit();await stable();height=150;commit();height=110;commit();await flush();
  await settle(true);await settle(true);
  assert.deepEqual(measured,[[390,220],[390,330],[390,110]],'Only the latest intrinsic height should follow a pending request');
  for(const h of [109.5,109,109.5,109]){height=h;resize();await stable();}
  assert.equal(measured.length,3,'Rounding across a one-pixel boundary should not move the card');
  commit();await stable();await settle(false);
  height=250;commit();resize();await flush();
  assert.equal(measured.length,4,'The rejection UI must not retry its own failed request');assert.equal(failure,1);
  observer.retry();await stable();assert.deepEqual(measured.at(-1),[390,250]);
  win.innerWidth=900;height=700;observer.configure('fixed');observer.configure('full',500);await stable();
  assert.equal(measured.length,5,'Full-screen sizing waits for outstanding transport');
  await settle(false);assert.deepEqual(measured.at(-1),[900,500]);assert.equal(failure,1,'A superseded failure must not pause full screen');
  observer.configure('fixed');resize();commit();await settle(false);assert.equal(measured.length,6);assert.equal(failure,1);
  observer.configure('full');win.innerWidth=390;await flush();
  observer.configure('fixed');observer.configure('full');win.innerWidth=850;await stable();
  assert.deepEqual(measured.slice(6),[[850,700]],'A timer from the intermediate mode must not dispatch');
  observer.configure('full',1000);await settle(true);
  assert.equal(measured.length,7,'An unconstraining host update is not a content redraw, even during dispatch');
  observer.configure('full',699);await stable();assert.deepEqual(measured.at(-1),[850,699]);
  resize();observer.stop();await settle(false);assert.equal(measured.length,8);assert.equal(failure,1);
});
test('only the authorized Business landing shares the selected market amounts and population',()=>{
  const data={bookings:{bookedUsd:3200000,planUsd:4800000,asOf:'2026-11-26'},filters:{marketId:'DE',channel:'partner'},evidence:{unit:'leads',numerator:8,denominator:60}};
  const home=(route,stage='information')=>snapshot({entry:30,stage,route,...data},'full').structuredContent;
  assert.deepEqual(home('business/home').bookings,{unit:'USD',asOf:'2026-11-26',booked:3200000,phasedPlan:4800000});
  assert.deepEqual(home('business/home').filters,data.filters);assert.deepEqual(home('business/home').evidence,data.evidence);
  for(const scope of [home('business/home','denied'),home('hr/home')]){assert.equal(scope.bookings,undefined);assert.equal(scope.evidence,undefined);}
});
