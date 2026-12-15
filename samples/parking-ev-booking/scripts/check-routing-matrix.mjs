import { assert, loadCatalog, readJson } from './shared.mjs';

const { catalog } = loadCatalog();
const toolNames = catalog.tools.map(tool => tool.tool);
const byTool = Object.fromEntries(catalog.tools.map(tool => [tool.tool, tool]));
const matrix = readJson('config', 'routing-matrix.json').rows;
const starters = readJson('config', 'conversation-starters.json').starters;

const prompts = [...starters.map(item => item.text), ...matrix.map(item => item.prompt)];
assert.equal(new Set(prompts.map(text => text.toLowerCase())).size, prompts.length, 'Prompts must be unique across starters and the matrix.');
assert.equal(new Set(matrix.map(row => row.id)).size, matrix.length, 'Matrix row ids must be unique.');

for (const starter of starters) {
  const tool = byTool[starter.tool];
  assert(tool, `Starter "${starter.title}" targets an unknown tool.`);
  for (const key of Object.keys(starter.properties)) {
    assert(tool.inputs.includes(key), `Starter "${starter.title}" uses ${key}, which ${starter.tool} does not accept.`);
  }
}

const routed = new Set();
for (const row of matrix) {
  assert(row.route === 'none' || toolNames.includes(row.route), `${row.id} routes to an unknown tool.`);
  assert(row.mustNotRoute.length > 0 && row.mustNotRoute.every(name => toolNames.includes(name)), `${row.id} needs valid must-not-route tools.`);
  assert(!row.mustNotRoute.includes(row.route), `${row.id} both routes to and excludes ${row.route}.`);
  if (row.route === 'none') {
    assert.deepEqual(new Set(row.mustNotRoute), new Set(toolNames), `${row.id} must exclude every tool.`);
    assert.deepEqual(row.properties, {}, `${row.id} cannot carry properties.`);
  } else {
    routed.add(row.route);
    for (const key of Object.keys(row.properties)) {
      assert(byTool[row.route].inputs.includes(key), `${row.id} uses ${key}, which ${row.route} does not accept.`);
    }
  }
  assert(row.why && row.why.trim(), `${row.id} needs a reason.`);
}
assert.deepEqual(routed, new Set(toolNames), 'Every tool needs at least one routed overlap row.');
assert(matrix.filter(row => row.route === 'none').length >= 2, 'Out-of-scope decline rows are required.');

console.log(`Verified ${starters.length} starters and ${matrix.length} overlap rows against the catalog.`);
