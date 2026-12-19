import fs from 'node:fs';
import path from 'node:path';
import { assert, readJson, root } from './shared.mjs';

const pkg = readJson('package.json');
const exact = {
  react: '18.3.1',
  'react-dom': '18.3.1',
  '@fluentui/react-components': '9.74.6',
  '@fluentui/react-icons': '2.0.314',
  '@griffel/react': '1.7.7',
  zod: '3.24.1',
  'zod-to-json-schema': '3.24.1',
  'd3-array': '3.2.5',
  'd3-scale': '4.0.3',
  'd3-shape': '3.2.1',
  '@types/react': '18.3.31',
  '@types/react-dom': '18.3.7',
  '@rushstack/heft': '1.3.2',
  typescript: '~5.8.0'
};
const all = { ...pkg.dependencies, ...pkg.devDependencies };
for (const [name, version] of Object.entries(exact)) {
  assert.equal(all[name], version, `${name} must be pinned to ${version}.`);
}
for (const name of Object.keys(all).filter(item => item.startsWith('@microsoft/sp-') || item.startsWith('@microsoft/spfx-') || item.startsWith('@microsoft/eslint-'))) {
  assert.equal(all[name], '1.24.2', `${name} must be aligned to SPFx 1.24.2.`);
}
assert(!all['@fluentui/react'], 'Fluent UI v8 (@fluentui/react) is not allowed.');
for (const [name, version] of Object.entries(all)) {
  assert(!/(?:beta|alpha|rc|preview|next|canary)/i.test(version), `${name} uses a preview specifier: ${version}`);
}
for (const field of ['overrides', 'resolutions']) {
  assert.equal(pkg[field]['@types/react'], '18.3.31', `${field}.@types/react must match.`);
}
assert.equal(pkg.overrides['@types/react-dom'], '18.3.7');

const installed = name => path.join(root, 'node_modules', ...name.split('/'), 'package.json');
if (fs.existsSync(installed('react'))) {
  for (const name of ['react', 'react-dom', '@types/react', '@types/react-dom', '@fluentui/react-components']) {
    assert.equal(JSON.parse(fs.readFileSync(installed(name), 'utf8')).version, exact[name], `Installed ${name} differs from the pin.`);
  }
}

// Source rules: Fluent tokens only, no Fluent v8, no inline style objects.
function* sourceFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* sourceFiles(full);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      yield full;
    }
  }
}
for (const file of sourceFiles(path.join(root, 'src'))) {
  const text = fs.readFileSync(file, 'utf8');
  const name = path.relative(root, file);
  assert(!/from '@fluentui\/react'/.test(text), `${name} imports Fluent UI v8.`);
  assert(!/#[0-9a-fA-F]{3,8}\b/.test(text.replace(/&#\d+;/g, '')), `${name} contains a hard-coded hex colour; use Fluent tokens.`);
  assert(!/\brgba?\(|\bhsla?\(/.test(text), `${name} contains a hard-coded colour function; use Fluent tokens.`);
  assert(!/style=\{\{/.test(text), `${name} uses an inline style object; use Griffel classes.`);
}
console.log('Verified exact pins, SPFx alignment, no preview tags, no Fluent v8, and token-only source colours.');
