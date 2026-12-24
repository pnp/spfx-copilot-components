// Proves test-only hooks (fake service, stale-capacity fixture, mutable clock, throwing storage) never ship.
// 1. Source: no production file may import a testing module or the concrete mock (other than createService.ts).
// 2. Output: no built asset (dist/, sharepoint/solution/debug/) may contain a hook name or a testing source path.
// 3. Positive control: the scanner is run against a string that must be flagged, so a broken scanner fails loudly.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

const HOOK_NAMES = [
  'FakeGiveTimeService',
  'fillOpportunity',
  'failNext',
  'ThrowingStorage',
  'MutableClock',
  'MemoryStorage',
  'testSupport.testing'
];

const scanText = (text) => {
  const hits = HOOK_NAMES.filter((name) => text.includes(name));
  if (/domain[\\/]testing[\\/]|\.testing\.tsx?/.test(text)) hits.push('testing source path');
  return hits;
};

const importViolations = (rel, text) => {
  const found = [];
  for (const match of text.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g)) {
    const spec = match[1];
    if (/(^|\/)testing(\/|$)/.test(spec) || /\.testing(\.tsx?)?$/.test(spec)) {
      found.push(`${rel} imports test-only module "${spec}"`);
    }
    if (/MockGiveTimeService$/.test(spec) && !rel.endsWith(`domain${sep}createService.ts`)) {
      found.push(`${rel} imports the concrete mock ("${spec}"); only createService.ts may`);
    }
  }
  return found;
};

const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
};

// ---- Positive controls ----
const control = scanText('class FakeGiveTimeService { fillOpportunity() {} } // src/domain/testing/x.testing.ts');
if (control.length < 3) failures.push(`output scanner positive control failed (found ${control.join(', ') || 'nothing'})`);
const importControl = importViolations(
  `src${sep}x.ts`,
  "import { a } from './testing/testSupport.testing'; import { b } from './MockGiveTimeService';"
);
if (importControl.length !== 2) failures.push(`import scanner positive control failed (found ${importControl.length} of 2)`);

// ---- 1. Source import graph ----
const isTestFile = (rel) =>
  /\.test\.tsx?$/.test(rel) || /\.testing\.tsx?$/.test(rel) || rel.split(sep).includes('testing');
const sourceFiles = walk(join(root, 'src')).filter((f) => /\.tsx?$/.test(f));
let productionFiles = 0;
for (const file of sourceFiles) {
  const rel = relative(root, file);
  if (isTestFile(rel)) continue;
  productionFiles++;
  failures.push(...importViolations(rel, readFileSync(file, 'utf8')));
}

// ---- 2. Built output ----
const outputDirs = [join(root, 'dist'), join(root, 'sharepoint', 'solution', 'debug')];
const outputs = outputDirs.flatMap((d) => walk(d)).filter((f) => /\.(js|map|json)$/.test(f));
let domainInBundle = false;
for (const file of outputs) {
  const text = readFileSync(file, 'utf8');
  if (text.includes('givetime.demo.overlay')) domainInBundle = true;
  const hits = scanText(text);
  if (hits.length) failures.push(`${relative(root, file)} contains test-only code: ${hits.join(', ')}`);
}
if (outputs.length === 0) failures.push('no built output found in dist/ — run the production build first');

if (failures.length) {
  console.error(`check:no-test-hooks FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `check:no-test-hooks OK (${productionFiles} production source files, ${outputs.length} built files scanned, positive control flagged ${control.length} hooks)`
);
console.log(
  domainInBundle
    ? '  domain code is in the bundle, and no hook was found in it.'
    : '  NOTE: the domain layer is not in the bundle yet (no component imports it), so the output scan is vacuous until Phase 3. The source import-graph check and ESLint rule are the active guards.'
);
