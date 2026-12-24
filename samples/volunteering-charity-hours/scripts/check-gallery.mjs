// Validates assets/sample.json against the README and the local gallery images.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const expect = (cond, message) => {
  if (!cond) failures.push(message);
};
const read = (p) => readFileSync(join(root, p), 'utf8');

const SAMPLE = 'volunteering-charity-hours';
const readme = read('README.md');
const samples = JSON.parse(read('assets/sample.json'));
expect(Array.isArray(samples) && samples.length === 1, 'sample.json must be a single-element array');
const s = samples[0] ?? {};

expect(s.name === `pnp-sp-dev-spfx-copilot-components-${SAMPLE}`, `name must be pnp-sp-dev-spfx-copilot-components-${SAMPLE}`);
expect(s.source === 'pnp', 'source must be pnp');
expect(s.url === `https://github.com/pnp/spfx-copilot-components/tree/main/samples/${SAMPLE}`, 'url mismatch');
expect(s.downloadUrl === `https://pnp.github.io/download-partial/?url=${s.url}`, 'downloadUrl mismatch');
expect(/^\d{4}-\d{2}-\d{2}$/.test(s.creationDateTime ?? '') && /^\d{4}-\d{2}-\d{2}$/.test(s.updateDateTime ?? ''), 'dates must be YYYY-MM-DD');
expect((s.shortDescription ?? '').length > 20 && Array.isArray(s.longDescription) && s.longDescription.length > 0, 'descriptions missing');
const meta = Object.fromEntries((s.metadata ?? []).map((m) => [m.key, m.value]));
expect(meta['SPFX-VERSION'] === '1.24.2', 'SPFX-VERSION must be 1.24.2');
expect(meta['SAMPLE-TYPE'] === 'SPFx-CopilotComponent', 'SAMPLE-TYPE must be SPFx-CopilotComponent');
expect(readme.includes('SPFx-1.24.2') || readme.includes('1.24.2'), 'README must state SPFx 1.24.2');
expect((s.authors ?? []).length > 0 && s.authors.every((a) => a.gitHubAccount && a.name), 'authors need gitHubAccount and name');
for (const a of s.authors ?? []) expect(readme.includes(`github.com/${a.gitHubAccount}`), `README must credit ${a.gitHubAccount}`);

const thumbs = s.thumbnails ?? [];
expect(thumbs.length >= 1, 'at least one thumbnail is required');
const orders = thumbs.map((t) => t.order);
expect(new Set(orders).size === orders.length, 'thumbnail order values must be unique');
for (const t of thumbs) {
  const local = join('assets', t.name);
  expect(t.url === `https://github.com/pnp/spfx-copilot-components/raw/main/samples/${SAMPLE}/assets/${t.name}`, `thumbnail url mismatch: ${t.name}`);
  expect(existsSync(join(root, local)), `thumbnail file missing: ${local}`);
  expect(typeof t.alt === 'string' && t.alt.length >= 40, `thumbnail ${t.name} needs meaningful alt text`);
  expect(readme.includes(`./assets/${t.name}`), `README must reference ${t.name}`);
  if (existsSync(join(root, local))) expect(statSync(join(root, local)).size < 1_500_000, `${t.name} is larger than 1.5 MB`);
}
expect(readme.trimEnd().endsWith(`<img src="https://m365-visitor-stats.azurewebsites.net/spfx-copilot-components/samples/${SAMPLE}" />`), 'README must end with the sample-specific m365-visitor-stats tracker');
expect((readme.match(/m365-visitor-stats/g) ?? []).length === 1, 'exactly one tracker line is allowed');

if (failures.length) {
  console.error(`check:gallery FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`check:gallery OK (${thumbs.length} thumbnails)`);
