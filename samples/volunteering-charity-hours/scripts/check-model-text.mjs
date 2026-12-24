// Verifies the model-facing text is aligned across the baseline, plug-in connector, included agent and tool descriptions.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const read = (p) => readFileSync(join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const expect = (cond, message) => {
  if (!cond) failures.push(message);
};

const TOOLS = [
  ['FindVolunteeringOpportunities', 'volunteeringOpportunities', 'VolunteeringOpportunities'],
  ['ShowMyVolunteering', 'myVolunteering', 'MyVolunteering'],
  ['LogVolunteeringHours', 'logVolunteeringHours', 'LogVolunteeringHours']
];
const EXCLUSIONS = [/payroll giving/i, /donation/i, /leave/i, /manager approval/i, /coordinator/i, /background-check/i, /other people|anyone else|else's/i, /charity research|charity advice/i];
const SUCCESS_CLAIMS = [/you(?:'|’)ve signed up/i, /you have been signed up/i, /hours (?:have been|are) logged/i, /successfully (?:signed|logged|submitted)/i];

const surfaces = {
  'copilot/instruction.txt': read('copilot/instruction.txt'),
  'copilot/ai-plugin.json description_for_model': json('copilot/ai-plugin.json').description_for_model,
  'givetime-plugin/ai-plugin.json description_for_model': json('givetime-plugin/ai-plugin.json').description_for_model,
  'givetime-plugin/declarativeAgent.json instructions': json('givetime-plugin/declarativeAgent.json').instructions
};

for (const [name, text] of Object.entries(surfaces)) {
  expect(/near me/.test(text) && /near the office/.test(text), `${name}: near me / near the office rule missing`);
  expect(/profile/i.test(text), `${name}: no-profile-inference rule missing`);
  expect(/one short sentence/i.test(text), `${name}: opening-response rule missing`);
  expect(/fictional|summary/i.test(text), `${name}: demo-data / follow-up wording missing`);
  expect(/summary/i.test(text), `${name}: model-context follow-up rule missing`);
  for (const re of EXCLUSIONS) expect(re.test(text), `${name}: exclusion ${re} missing`);
  for (const re of SUCCESS_CLAIMS) expect(!re.test(text), `${name}: contains a success claim ${re}`);
  expect(!/not returned|wasn.t returned|no results returned/i.test(text), `${name}: must not tell the model to say data was not returned`);
}
for (const [tool] of TOOLS) {
  for (const name of ['copilot/instruction.txt', 'copilot/ai-plugin.json description_for_model', 'givetime-plugin/ai-plugin.json description_for_model', 'givetime-plugin/declarativeAgent.json instructions']) {
    expect(surfaces[name].includes(tool), `${name}: tool ${tool} missing`);
  }
}

const connector = json('givetime-plugin/manifest.json').agentConnectors[0].description;
expect(/Arguments only filter or prefill/.test(connector), 'connector description: prefill-only rule missing');
expect(/fictional/i.test(connector), 'connector description: demo-data boundary missing');
for (const re of [/payroll giving/i, /donations/i, /leave/i, /manager approval/i, /coordinator/i, /background check/i, /other people/i, /charity advice/i]) {
  expect(re.test(connector), `connector description: exclusion ${re} missing`);
}

for (const [tool, dir, cls] of TOOLS) {
  const m = json(`src/copilotComponents/${dir}/${cls}CopilotComponent.manifest.json`);
  const d = m.tools[0].description.default;
  expect(/Use when|Opens|Use/.test(d) && /Do not use/.test(d), `${tool}: description needs Use when / Do not use boundaries`);
  expect(/never|only|nothing is submitted/i.test(d), `${tool}: description must say arguments only filter or prefill`);
  expect(d.length <= 1000, `${tool}: description too long`);
}
const find = json('src/copilotComponents/volunteeringOpportunities/VolunteeringOpportunitiesCopilotComponent.manifest.json').tools[0].description.default;
expect(/near me/.test(find) && /near the office/.test(find), 'FindVolunteeringOpportunities: near me / near the office rule missing');

// Tenant failure contract: the model wrote its own London/Wimbledon text, listed generic categories and called the card's data unconfirmed.
const OPENING = "I've opened GiveTime with volunteering opportunities for January. Use the card to browse, filter and review sign-up.";
for (const [name, text] of Object.entries(surfaces)) {
  expect(/source of truth/i.test(text), `${name}: source-of-truth rule missing`);
  expect(/general knowledge/i.test(text), `${name}: no-general-knowledge rule missing`);
  expect(text.includes(OPENING), `${name}: exact opening-reply example missing`);
  expect(/Wimbledon/.test(text) && /London/.test(text), `${name}: Wimbledon/London no-inference rule missing`);
  expect(/home/i.test(text) && /office/i.test(text) && /timezone/i.test(text), `${name}: profile/office/home/timezone inference ban missing`);
  expect(/never add suggested, example/i.test(text), `${name}: no-invented-categories rule missing`);
  expect(/unconfirmed|cannot be confirmed/i.test(text), `${name}: unconfirmed-availability ban missing`);
  expect(/categories/i.test(text) && /counts/i.test(text) && /dates beyond the requested month/i.test(text), `${name}: opening-reply must forbid categories, counts and extra dates`);
  expect(/next message/i.test(text) && /check the card/i.test(text), `${name}: follow-up-only-from-summary or check-the-card rule missing`);
}
expect(/source of truth/i.test(connector) && /never infer a location/i.test(connector) && /one short sentence/i.test(connector), 'connector description: source-of-truth, no-location-inference or opening-reply rule missing');
const toolText = {};
for (const [tool, dir, cls] of TOOLS) {
  toolText[tool] = json(`src/copilotComponents/${dir}/${cls}CopilotComponent.manifest.json`).tools[0].description.default;
  expect(/one short sentence pointing to the card/i.test(toolText[tool]), `${tool}: opening-reply rule missing from description`);
  expect(/fictional demo data|general knowledge/i.test(toolText[tool]), `${tool}: demo-data / source-of-truth wording missing`);
}
expect(/source of truth/i.test(find) && /Wimbledon/.test(find) && /London/.test(find) && /do not list or invent/i.test(find), 'FindVolunteeringOpportunities: source-of-truth or no-location-inference wording missing');
const findProps = read('src/copilotComponents/volunteeringOpportunities/VolunteeringOpportunitiesCopilotComponentProperties.ts');
expect(/never take it from the user\\'s profile, office, home, Wimbledon or London/.test(findProps), 'locationLabel description: no-inference rule missing');
expect(/Do not list causes or opportunities in text/.test(findProps), 'cause description: no-listing rule missing');

const baseStarters = JSON.stringify(json('copilot/declarativeAgent.json').conversation_starters);
expect(baseStarters === JSON.stringify(json('givetime-plugin/declarativeAgent.json').conversation_starters), 'starters differ between baseline and plug-in agent');

if (failures.length) {
  console.error(`check:model-text FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('check:model-text OK');
