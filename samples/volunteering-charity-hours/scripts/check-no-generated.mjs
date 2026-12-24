// Fails if a generated package, ZIP or tenant URL is tracked or about to be committed from this sample.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', '.'], {
  cwd: root,
  encoding: 'utf8'
})
  .split('\n')
  .map((f) => f.trim())
  .filter(Boolean);

const BINARY = /\.(png|jpg|jpeg|gif|ico|woff2?)$/i;
const SELF = 'scripts/check-no-generated.mjs';
for (const file of files) {
  if (/\.(sppkg|zip)$/i.test(file)) failures.push(`generated package is not ignored: ${file}`);
  if (/^(solution|teams|lib|dist|temp)\//.test(file)) failures.push(`build output is not ignored: ${file}`);
  if (BINARY.test(file) || file === SELF || file === 'package-lock.json') continue;
  let text;
  try {
    text = readFileSync(join(root, file), 'utf8');
  } catch {
    continue;
  }
  if (/\b[a-z0-9-]+(-admin|-my)?\.sharepoint\.com\b/i.test(text)) failures.push(`tenant URL in ${file}`);
}

if (failures.length) {
  console.error(`check:no-generated FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`check:no-generated OK (${files.length} candidate files in ${relative(process.cwd(), root) || '.'})`);
