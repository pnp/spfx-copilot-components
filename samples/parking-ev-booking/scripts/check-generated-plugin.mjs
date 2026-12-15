import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import unzipper from 'unzipper';
import { assert, loadCatalog, readJson, readText, root } from './shared.mjs';

const { catalog, manifests } = loadCatalog();
const folder = path.join(root, 'sharepoint', 'solution', 'debug', 'ClientSideAssets');
const zipFiles = fs.readdirSync(folder).filter(name => name.endsWith('.zip'));
assert.equal(zipFiles.length, 1, 'Expected one generated agent ZIP.');
const archive = await unzipper.Open.file(path.join(folder, zipFiles[0]));
async function entry(name) {
  const file = archive.files.find(item => item.path === name);
  assert(file, `Missing generated ${name}`);
  return JSON.parse((await file.buffer()).toString('utf8'));
}

const plugin = await entry('ai-plugin.json');
assert.equal(plugin.$schema, 'https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json');
assert.equal(plugin.schema_version, 'v2.4');
assert.equal(plugin.name_for_human, catalog.agent.nameForHuman);
assert.deepEqual(plugin.functions, []);
assert.equal(plugin.runtimes.length, 1);
const runtime = plugin.runtimes[0];
assert.equal(runtime.type, 'RemoteMCPServer');
assert.deepEqual(runtime.run_for_functions, ['*']);
assert.deepEqual(runtime.spec, { url: '{{TENANT_MCP_URL}}' });
assert.equal(runtime.auth.type, 'None');
for (const [name, maximum] of [['name_for_human', 20], ['description_for_human', 100], ['description_for_model', 2048]]) {
  assert(typeof plugin[name] === 'string' && plugin[name].trim() && [...plugin[name]].length <= maximum, `Invalid ${name}`);
}

const agent = await entry('declarativeAgent.json');
const starters = readJson('config', 'conversation-starters.json').starters.map(({ title, text }) => ({ title, text }));
assert.deepEqual(agent.conversation_starters, starters, 'Packaged starters are stale.');
const instructions = readText('copilot', 'instruction.txt').trim();
assert(agent.instructions.replace(/\r\n/g, '\n').includes(instructions), 'Packaged instructions are stale.');

const require = createRequire(path.join(root, 'package.json'));
for (const { tool, manifest } of manifests) {
  const schema = require(path.join(root, 'lib-commonjs', 'copilotComponents', tool.folder, `${tool.component}CopilotComponentProperties.js`)).default;
  assert(!schema.required?.length, `${tool.tool} must accept a useful empty invocation.`);
  assert.deepEqual(Object.keys(schema.properties).sort(), [...tool.inputs].sort(), `${tool.tool} schema inputs differ from the catalog.`);
  const serialized = JSON.stringify(schema);
  assert(!/"(?:minLength|maxLength|minimum|maximum|pattern|format)"/.test(serialized), `${tool.tool} schema uses non-portable keywords.`);
  for (const [key, value] of Object.entries(schema.properties)) {
    assert(value.description && value.description.length > 20, `${tool.tool}.${key} needs a meaningful description.`);
  }
  assert.equal(manifest.tools[0].name, tool.tool);
}
for (const starter of readJson('config', 'conversation-starters.json').starters) {
  const tool = catalog.tools.find(item => item.tool === starter.tool);
  const schema = require(path.join(root, 'lib-commonjs', 'copilotComponents', tool.folder, `${tool.component}CopilotComponentProperties.js`)).default;
  for (const [key, value] of Object.entries(starter.properties)) {
    const allowed = schema.properties[key].enum;
    assert(!allowed || allowed.includes(value), `Starter "${starter.title}" has unsupported ${key}.`);
  }
}
console.log('Verified GA dynamic MCP discovery, portable schemas, three tools and packaged starters/instructions.');
