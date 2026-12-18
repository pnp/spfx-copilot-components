// Asserts the frozen GiveTime identities (todo.md section 1) against the real files.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const read = (p) => readFileSync(join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const expect = (cond, message) => {
  if (!cond) failures.push(message);
};
const equal = (actual, expected, label) =>
  expect(actual === expected, `${label}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(actual)}`);
const maxLen = (value, limit, label) =>
  expect(typeof value === 'string' && value.length <= limit, `${label}: ${value?.length} chars exceeds ${limit}`);

const TOOLS = [
  {
    name: 'FindVolunteeringOpportunities',
    dir: 'volunteeringOpportunities',
    cls: 'VolunteeringOpportunities',
    id: '285e2a85-55af-46f6-97f0-1ff5b4bfa83c'
  },
  { name: 'ShowMyVolunteering', dir: 'myVolunteering', cls: 'MyVolunteering', id: 'bd2ec0f7-6a9e-412c-bfac-2a0bd34b2db7' },
  {
    name: 'LogVolunteeringHours',
    dir: 'logVolunteeringHours',
    cls: 'LogVolunteeringHours',
    id: '335dedf2-177a-4990-af11-7d18e4d3d587'
  }
];

const plugin = json('copilot/ai-plugin.json');
const agent = json('copilot/declarativeAgent.json');
const manifest = json('copilot/manifest.json');
const instruction = read('copilot/instruction.txt');
const agentConfig = json('config/copilot-agent.json');
const pkg = json('config/package-solution.json');
const bundles = json('config/config.json').bundles;

equal(plugin.namespace, 'giveTime', 'ai-plugin namespace');
equal(plugin.name_for_human, 'GiveTime', 'ai-plugin name_for_human');
maxLen(plugin.name_for_human, 20, 'name_for_human');
maxLen(plugin.description_for_human, 100, 'description_for_human');
maxLen(plugin.description_for_model, 2048, 'description_for_model');
expect(!('contact_email' in plugin), 'ai-plugin must not contain contact_email (todo.md E17)');

equal(agent.name, 'GiveTime', 'declarative agent name');
equal(agent.actions?.[0]?.id, 'giveTimeAction', 'action id');
equal(agent.actions?.[0]?.file, 'ai-plugin.json', 'action file');
equal(agent.conversation_starters?.length, 4, 'conversation starter count');
equal(agent.instructions, "$[file('instruction.txt')]", 'baseline instructions reference');

equal(manifest.name?.short, 'GiveTime', 'manifest name.short');
maxLen(manifest.description?.short, 80, 'manifest description.short');
equal(manifest.copilotAgents?.declarativeAgents?.[0]?.id, 'giveTimeAgent', 'manifest agent id');
equal(manifest.id, 'd087d765-f2a0-439c-a287-60b6ff73a13b', 'baseline app id');
equal(manifest.developer?.name, 'PnP Community', 'developer name');
expect(manifest.accentColor && manifest.accentColor.toUpperCase() !== '#FFFFFF', 'accentColor must not be the generator default');
expect(!('webApiPermissionRequests' in (manifest.webApplicationInfo ?? {})), 'no API permission requests');

equal(agentConfig.agents?.[0]?.name?.default, 'GiveTime', 'copilot-agent name');
equal(pkg.solution.name, 'givetime-volunteering-charity-hours-client-side-solution', 'solution name');
equal(pkg.solution.developer.name, 'PnP Community', 'package developer name');
expect(!/@/.test(JSON.stringify(pkg.solution.developer)), 'package developer contains an e-mail address');
equal(Object.keys(bundles).join(','), 'givetime-copilot-components', 'single shared bundle');

const bundleComponents = bundles['givetime-copilot-components']?.components ?? [];
equal(bundleComponents.length, 3, 'entries in shared bundle');

const ids = new Set();
for (const tool of TOOLS) {
  const manifestPath = `src/copilotComponents/${tool.dir}/${tool.cls}CopilotComponent.manifest.json`;
  const m = json(manifestPath);
  equal(m.id, tool.id, `${tool.cls} component id`);
  equal(m.tools?.length, 1, `${tool.cls} tool count`);
  equal(m.tools?.[0]?.name, tool.name, `${tool.cls} tool name`);
  maxLen(m.tools?.[0]?.description?.default, 1000, `${tool.name} tool description`);
  expect(
    JSON.stringify(m.capabilities?.availableDisplayModes) === '["inline","fullscreen"]',
    `${tool.cls} availableDisplayModes`
  );
  expect(agentConfig.agents?.[0]?.components?.includes(tool.id), `${tool.name} missing from copilot-agent.json`);
  expect(instruction.includes(tool.name), `${tool.name} missing from instruction.txt`);
  expect(plugin.description_for_model.includes(tool.name), `${tool.name} missing from description_for_model`);
  expect(
    bundleComponents.some((c) => c.manifest.endsWith(`${tool.cls}CopilotComponent.manifest.json`)),
    `${tool.name} missing from the shared bundle`
  );
  expect(!ids.has(tool.id), `duplicate component id ${tool.id}`);
  ids.add(tool.id);
}

for (const text of [plugin.description_for_model, instruction]) {
  expect(/near me/.test(text) && /near the office/.test(text), 'near me / near the office rule missing');
  expect(/profile/i.test(text), 'no-profile-inference rule missing');
}
expect(/one short sentence/.test(instruction), 'opening-response rule missing from instruction.txt');
expect(/one short sentence/.test(plugin.description_for_model), 'opening-response rule missing from description_for_model');
maxLen(instruction, 4000, 'instruction.txt');

const forbidden = [/\.sharepoint\.com/i, /contoso/i, /example\.invalid/i, /\$\[(?!file\('instruction\.txt'\)\])/];
for (const file of ['copilot/ai-plugin.json', 'copilot/declarativeAgent.json', 'copilot/manifest.json', 'config/package-solution.json']) {
  const text = read(file);
  for (const re of forbidden) expect(!re.test(text), `${file} matches forbidden pattern ${re}`);
}

// Plug-in package (Phase 5): identities, endpoint pairing and the five-file shape.
const PLUGIN_FILES = ['manifest.json', 'declarativeAgent.json', 'ai-plugin.json', 'color.png', 'outline.png'];
for (const f of PLUGIN_FILES) expect(existsSync(join(root, 'givetime-plugin', f)), `givetime-plugin/${f} is missing`);
if (PLUGIN_FILES.every((f) => existsSync(join(root, 'givetime-plugin', f)))) {
  const pm = json('givetime-plugin/manifest.json');
  const pa = json('givetime-plugin/declarativeAgent.json');
  const pp = json('givetime-plugin/ai-plugin.json');
  const connector = pm.agentConnectors?.[0];
  const url = connector?.toolSource?.remoteMcpServer?.mcpServerUrl;
  const review = `https://spfx-review.invalid/_api/mcp/spfx?solutionId=${pkg.solution.id}`;
  equal(pa.name, 'GiveTime Plugin', 'plug-in agent name');
  equal(pm.name?.short, 'GiveTime Plugin', 'plug-in app name.short');
  maxLen(pm.description?.short, 80, 'plug-in description.short');
  expect(/^[0-9a-f-]{36}$/.test(pm.id) && pm.id !== manifest.id && pm.id !== pkg.solution.id, 'plug-in app id must be a distinct GUID');
  equal(pm.agentConnectors?.length, 1, 'agentConnectors count');
  equal(connector?.id, 'givetime-tools', 'connector id');
  maxLen(connector?.description, 4000, 'connector description');
  equal(url, review, 'review endpoint (tracked files must carry the non-routable review endpoint)');
  equal(connector?.toolSource?.remoteMcpServer?.authorization?.type, 'None', 'connector authorization');
  expect(!('mcpToolDescription' in (connector?.toolSource?.remoteMcpServer ?? {})), 'mcpToolDescription must be omitted');
  equal(pp.namespace, 'giveTimePlugin', 'plug-in namespace');
  equal(pp.name_for_human, 'GiveTime Plugin', 'plug-in name_for_human');
  maxLen(pp.name_for_human, 20, 'plug-in name_for_human');
  maxLen(pp.description_for_human, 100, 'plug-in description_for_human');
  maxLen(pp.description_for_model, 2048, 'plug-in description_for_model');
  expect(!('contact_email' in pp), 'plug-in ai-plugin must not contain contact_email');
  expect(Array.isArray(pp.functions) && pp.functions.length === 0, 'plug-in functions must be []');
  equal(pp.runtimes?.[0]?.type, 'RemoteMCPServer', 'plug-in runtime type');
  equal(pp.runtimes?.[0]?.spec?.url, url, 'ai-plugin spec.url must equal the manifest connector URL');
  equal(JSON.stringify(pp.runtimes?.[0]?.run_for_functions), '["*"]', 'run_for_functions');
  equal(pa.actions?.[0]?.id, 'giveTimePluginAction', 'plug-in action id');
  expect(typeof pa.instructions === 'string' && !/\$\[|\{\{/.test(pa.instructions), 'plug-in instructions must be literal');
  maxLen(pa.instructions, 4000, 'plug-in instructions');
  equal(JSON.stringify(pa.conversation_starters), JSON.stringify(agent.conversation_starters), 'plug-in starters must equal the baseline starters');
  for (const f of ['manifest.json', 'declarativeAgent.json', 'ai-plugin.json']) {
    const text = read(`givetime-plugin/${f}`);
    expect(!/\.sharepoint\.com/i.test(text) && !/contoso/i.test(text), `givetime-plugin/${f} contains a tenant URL`);
  }
  for (const key of ['websiteUrl', 'privacyUrl', 'termsOfUseUrl']) {
    equal(pm.developer?.[key], manifest.developer?.[key], `developer.${key} must match the baseline manifest`);
    expect(!/LICENSE/.test(pm.developer?.[key] ?? ''), `developer.${key} must not point at the repository LICENSE`);
  }
  expect(!/LICENSE/.test(read('config/package-solution.json')), 'config/package-solution.json must not point at the repository LICENSE');
}

if (failures.length) {
  console.error(`check:identities FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('check:identities OK');
