import { assert, loadCatalog, readJson, readText } from './shared.mjs';

const { catalog, manifests } = loadCatalog();
const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const toolNames = catalog.tools.map(tool => tool.tool);
assert.equal(new Set(toolNames).size, toolNames.length, 'Tool names must be unique.');
assert.equal(toolNames.length, 3, 'ParkWise is frozen at three tools.');

const config = readJson('config', 'config.json');
const bundles = Object.keys(config.bundles);
assert.deepEqual(bundles, [catalog.agent.bundle], 'Exactly one shared bundle is expected.');
const bundled = config.bundles[catalog.agent.bundle].components.map(item => item.manifest);

const ids = new Set();
const descriptions = new Set();
for (const { tool, file, manifest } of manifests) {
  assert.equal(manifest.componentType, 'CopilotComponent', `${tool.component} must be a Copilot Component.`);
  assert.equal(manifest.copilotType, 'Ux');
  assert(guidPattern.test(manifest.id), `${tool.component} needs a generated GUID.`);
  assert(!ids.has(manifest.id), `${tool.component} reuses a GUID.`);
  ids.add(manifest.id);
  assert.equal(manifest.alias, `${tool.component}CopilotComponent`);
  assert.deepEqual(manifest.capabilities.availableDisplayModes, ['inline', 'fullscreen']);
  assert.equal(manifest.tools.length, 1, `${tool.component} must own exactly one tool.`);
  assert.equal(manifest.tools[0].name, tool.tool);
  const description = manifest.tools[0].description.default;
  assert.equal(description, tool.description, `${tool.tool} manifest description differs from the catalog.`);
  assert(description.includes('Use when'), `${tool.tool} needs a "Use when" boundary.`);
  assert(description.includes('Do not use when'), `${tool.tool} needs a "Do not use when" boundary.`);
  for (const sibling of tool.siblings) {
    assert(description.includes(sibling), `${tool.tool} must name its nearest sibling ${sibling}.`);
  }
  assert(!descriptions.has(description), `${tool.tool} shares description text with another tool.`);
  descriptions.add(description);
  assert(bundled.includes(`./${file.replace(/\\/g, '/')}`), `${tool.component} is missing from the shared bundle.`);
  assert(config.localizedResources[`${tool.component}CopilotComponentStrings`], `${tool.component} strings are not registered.`);
}

const agentConfig = readJson('config', 'copilot-agent.json');
assert.equal(agentConfig.agents.length, 1);
assert.equal(agentConfig.agents[0].name.default, catalog.agent.name);
assert.deepEqual(new Set(agentConfig.agents[0].components), ids, 'copilot-agent.json must list exactly the three component GUIDs.');

const plugin = readJson('copilot', 'ai-plugin.json');
assert.equal(plugin.schema_version, 'v2.4');
assert.equal(plugin.namespace, catalog.agent.pluginNamespace);
assert.equal(plugin.name_for_human, catalog.agent.nameForHuman);
assert.equal(plugin.description_for_human, catalog.agent.descriptionForHuman);
for (const [name, maximum] of [['name_for_human', 20], ['description_for_human', 100], ['description_for_model', 2048]]) {
  assert(typeof plugin[name] === 'string' && plugin[name].trim() && [...plugin[name]].length <= maximum, `Invalid ${name}.`);
}
for (const tool of toolNames) {
  assert(plugin.description_for_model.includes(tool), `description_for_model must mention ${tool}.`);
}

const agent = readJson('copilot', 'declarativeAgent.json');
assert.equal(agent.version, 'v1.8');
assert.equal(agent.name, catalog.agent.name);
const starters = readJson('config', 'conversation-starters.json').starters;
assert.deepEqual(agent.conversation_starters, starters.map(({ title, text }) => ({ title, text })), 'declarativeAgent.json starters must match config/conversation-starters.json.');
for (const starter of starters) {
  assert(toolNames.includes(starter.tool), `Starter "${starter.title}" targets an unknown tool.`);
}
const instruction = readText('copilot', 'instruction.txt');
for (const tool of toolNames) {
  assert(instruction.includes(tool), `instruction.txt must mention ${tool}.`);
}

const teams = readJson('copilot', 'manifest.json');
assert.equal(teams.name.short, catalog.agent.name);

// Standard chat is steered by these model-facing texts, so every copy must carry the same default-office and opening-reply rules.
const modelFacing = {
  'plug-in connector': readJson('parkwise-plugin', 'manifest.json').agentConnectors[0].description,
  'plug-in description_for_model': readJson('parkwise-plugin', 'ai-plugin.json').description_for_model,
  'agent description_for_model': readJson('copilot', 'ai-plugin.json').description_for_model,
  'ShowParkingAvailability description': catalog.tools.find(tool => tool.tool === 'ShowParkingAvailability').description,
  'instruction.txt': instruction,
  'plug-in declarativeAgent instructions': readJson('parkwise-plugin', 'declarativeAgent.json').instructions
};
for (const [name, text] of Object.entries(modelFacing)) {
  for (const [label, pattern] of [['London HQ default', /London HQ/], ['no Wimbledon inference', /Wimbledon/], ['one short sentence opening reply', /one short sentence/], ['no "cannot be confirmed"', /cannot be confirmed/], ['no invented details', /never invent/i]]) {
    assert(pattern.test(text), `${name} must state: ${label}.`);
  }
}
for (const name of ['plug-in description_for_model', 'agent description_for_model']) {
  assert([...modelFacing[name]].length <= 2048, `${name} exceeds 2048 characters.`);
}
for (const name of ['plug-in connector', 'plug-in description_for_model', 'agent description_for_model']) {
  assert(/permits/.test(modelFacing[name]) && /(other people's|another person's) bookings/.test(modelFacing[name]), `${name} must keep the routing exclusions.`);
}

console.log(`Verified ${toolNames.length} tools, unique GUIDs, one shared bundle, descriptions, plugin v2.4 and ${starters.length} starters.`);
