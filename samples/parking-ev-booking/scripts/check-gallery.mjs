import fs from 'node:fs';
import path from 'node:path';
import { assert, readJson, root } from './shared.mjs';

// assets/sample.json needs real screenshots, which arrive in Phase 5. Until then the check is
// pending; Phase 5 switches package.json to `check:gallery -- --require`.
const required = process.argv.includes('--require');
const file = path.join(root, 'assets', 'sample.json');
if (!fs.existsSync(file)) {
  assert(!required, 'assets/sample.json is required.');
  console.log('assets/sample.json not created yet (Phase 5); gallery check pending.');
  process.exit(0);
}

const entries = readJson('assets', 'sample.json');
assert(Array.isArray(entries) && entries.length === 1, 'sample.json must contain exactly one entry.');
const [sample] = entries;
assert.equal(sample.name, 'pnp-spfx-copilot-components-parking-ev-booking');
assert.equal(sample.source, 'pnp');
for (const key of ['title', 'shortDescription', 'url', 'downloadUrl', 'creationDateTime', 'updateDateTime']) {
  assert(typeof sample[key] === 'string' && sample[key].trim(), `${key} is required.`);
}
assert(sample.url.endsWith('/samples/parking-ev-booking'), 'url must point at the sample folder.');
const meta = Object.fromEntries(sample.metadata.map(item => [item.key, item.value]));
assert.equal(meta['SAMPLE-TYPE'], 'SPFx-CopilotComponent');
assert.equal(meta['CLIENT-SIDE-DEV'], 'React');
assert.equal(meta['SPFX-VERSION'], '1.24.2');
assert(sample.thumbnails.some(item => item.type === 'image'), 'At least one image thumbnail is required.');
const orders = sample.thumbnails.map(item => item.order);
assert.equal(new Set(orders).size, orders.length, 'Thumbnail order values must be unique.');
for (const thumbnail of sample.thumbnails) {
  assert(thumbnail.alt?.trim(), 'Every thumbnail needs alt text.');
  const local = path.join(root, 'assets', path.basename(new URL(thumbnail.url).pathname));
  assert(fs.existsSync(local), `Thumbnail file missing: ${path.basename(local)}`);
}
assert(sample.authors.length > 0 && sample.references.length > 0 && sample.longDescription.length > 0);
console.log('assets/sample.json passes the structural gallery checks.');
