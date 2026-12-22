// Contract for the text the model reads. A keyword check was not enough: the tenant model still wrote London/Wimbledon
// text and generic categories, because nothing stated the source-of-truth, opening-reply and no-invention rules.
const fs = require('fs') as { readFileSync(path: string, encoding: string): string }; // eslint-disable-line @typescript-eslint/no-require-imports

const read = (p: string): string => fs.readFileSync((process as unknown as { cwd(): string }).cwd() + '/' + p, 'utf8');
const json = (p: string): any => JSON.parse(read(p)); // eslint-disable-line @typescript-eslint/no-explicit-any

const OPENING = "I've opened GiveTime with volunteering opportunities for January. Use the card to browse, filter and review sign-up.";

const full: Record<string, string> = {
  'copilot/instruction.txt': read('copilot/instruction.txt'),
  'copilot/ai-plugin.json': json('copilot/ai-plugin.json').description_for_model,
  'givetime-plugin/ai-plugin.json': json('givetime-plugin/ai-plugin.json').description_for_model,
  'givetime-plugin/declarativeAgent.json': json('givetime-plugin/declarativeAgent.json').instructions
};

const toolDescription = (dir: string, cls: string): string =>
  json(`src/copilotComponents/${dir}/${cls}CopilotComponent.manifest.json`).tools[0].description.default;

describe('model-facing text contract', () => {
  Object.keys(full).forEach((name) => {
    it(`${name} states the opening-reply, source-of-truth, no-inference and no-invention rules`, () => {
      const text = full[name];
      expect(text).toContain(OPENING);
      expect(text).toMatch(/source of truth/i);
      expect(text).toMatch(/general knowledge/i);
      expect(text).toMatch(/Wimbledon/);
      expect(text).toMatch(/London/);
      expect(text).toMatch(/never add suggested, example/i);
      expect(text).toMatch(/unconfirmed|cannot be confirmed/i);
      expect(text).toMatch(/dates beyond the requested month/i);
      expect(text).toMatch(/near me/);
      expect(text).toMatch(/near the office/);
      expect(text).toMatch(/next message/i);
      expect(text).toMatch(/check the card/i);
      expect(text).toMatch(/payroll giving/i);
      expect(text).toMatch(/leave/i);
    });
  });

  it('the connector description and every tool description carry the source-of-truth and opening-reply rules', () => {
    const connector: string = json('givetime-plugin/manifest.json').agentConnectors[0].description;
    expect(connector).toMatch(/source of truth/i);
    expect(connector).toMatch(/never infer a location/i);
    expect(connector).toMatch(/one short sentence/i);
    expect(connector).toMatch(/fictional/i);
    [
      toolDescription('volunteeringOpportunities', 'VolunteeringOpportunities'),
      toolDescription('myVolunteering', 'MyVolunteering'),
      toolDescription('logVolunteeringHours', 'LogVolunteeringHours')
    ].forEach((d) => {
      expect(d).toMatch(/one short sentence pointing to the card/i);
      expect(d).toMatch(/fictional demo data|general knowledge/i);
      expect(d.length).toBeLessThanOrEqual(1000);
    });
    const find = toolDescription('volunteeringOpportunities', 'VolunteeringOpportunities');
    expect(find).toMatch(/source of truth/i);
    expect(find).toMatch(/Wimbledon/);
    expect(find).toMatch(/London/);
  });

  it('property descriptions forbid profile-derived locations and listing causes in text', () => {
    const props = read('src/copilotComponents/volunteeringOpportunities/VolunteeringOpportunitiesCopilotComponentProperties.ts');
    expect(props).toMatch(/never take it from the user\\'s profile, office, home, Wimbledon or London/);
    expect(props).toMatch(/Do not list causes or opportunities in text/);
  });

  it('no surface contradicts the rules by claiming success or offering suggested categories', () => {
    Object.keys(full).forEach((name) => {
      expect(full[name]).not.toMatch(/you(?:'|’)ve signed up|hours (?:have been|are) logged/i);
      expect(full[name]).not.toMatch(/Wimbledon (?:is|has)|in London/i);
    });
  });

  it('tool descriptions are bounded', () => {
    expect(Object.keys(full).every((k) => full[k].length < 8000)).toBe(true);
  });
});
