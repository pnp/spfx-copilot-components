// Inspects the compiled tool schemas (run after `heft build`): only the portable keyword subset may appear.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const libDir = join(root, 'lib-commonjs', 'copilotComponents');
const failures = [];
const FORBIDDEN = [
  'minLength', 'maxLength', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum',
  'multipleOf', 'pattern', 'format', 'default', '$ref', 'anyOf', 'oneOf', 'allOf', 'not'
];
const ALLOWED_PROP_KEYS = new Set(['type', 'enum', 'description']);
const EXPECTED = {
  volunteeringOpportunities: ['cause', 'locationLabel', 'dateFrom', 'dateTo', 'virtualOnly', 'teamFriendly', 'focus'],
  myVolunteering: ['focus', 'year'],
  logVolunteeringHours: ['opportunityId', 'charityId', 'date', 'hours', 'timeType']
};

if (!existsSync(libDir)) {
  console.error('check:schema FAILED: lib-commonjs/copilotComponents is missing; run `heft build` first');
  process.exit(1);
}

const walk = (value, path) => {
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN.includes(key)) failures.push(`${path}.${key} uses a non-portable keyword`);
      walk(child, `${path}.${key}`);
    }
  }
};

for (const dir of readdirSync(libDir).filter((d) => statSync(join(libDir, d)).isDirectory())) {
  const file = readdirSync(join(libDir, dir)).find((f) => f.endsWith('CopilotComponentProperties.js'));
  if (!file) continue;
  const loaded = require(join(libDir, dir, file)).default;
  const schema = loaded.default ?? loaded;
  walk(schema, `${dir}`);
  if (schema.type !== 'object') failures.push(`${dir}: root type must be object`);
  if (schema.required && schema.required.length) failures.push(`${dir}: arguments must all be optional`);
  const names = Object.keys(schema.properties ?? {});
  const expected = EXPECTED[dir];
  if (!expected) failures.push(`${dir}: unknown component folder`);
  else if (names.sort().join() !== [...expected].sort().join()) failures.push(`${dir}: properties ${names} differ from contract ${expected}`);
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    for (const key of Object.keys(prop)) {
      if (!ALLOWED_PROP_KEYS.has(key)) failures.push(`${dir}.${name} has non-portable key "${key}"`);
    }
    if (!prop.description) failures.push(`${dir}.${name} has no description`);
  }
  console.log(`check:schema ${dir}: ${names.length} properties inspected`);
}

if (failures.length) {
  console.error(`check:schema FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('check:schema OK');
