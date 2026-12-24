import findSchema from './volunteeringOpportunities/VolunteeringOpportunitiesCopilotComponentProperties';
import showSchema from './myVolunteering/MyVolunteeringCopilotComponentProperties';
import logSchema from './logVolunteeringHours/LogVolunteeringHoursCopilotComponentProperties';

interface IProp {
  type?: string;
  enum?: string[];
  description?: string;
}
interface ISchema {
  type: string;
  properties: Record<string, IProp>;
  required?: string[];
}

const FORBIDDEN_KEYWORDS: string[] = [
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'pattern',
  'format',
  'default',
  '$ref',
  'anyOf',
  'oneOf',
  'allOf'
];

const SCHEMAS: [string, ISchema, string[]][] = [
  [
    'FindVolunteeringOpportunities',
    findSchema as unknown as ISchema,
    ['cause', 'locationLabel', 'dateFrom', 'dateTo', 'virtualOnly', 'teamFriendly', 'focus']
  ],
  ['ShowMyVolunteering', showSchema as unknown as ISchema, ['focus', 'year']],
  [
    'LogVolunteeringHours',
    logSchema as unknown as ISchema,
    ['opportunityId', 'charityId', 'date', 'hours', 'timeType']
  ]
];

describe.each(SCHEMAS)('%s exported JSON schema', (_tool, schema, expectedProperties) => {
  test('exposes exactly the contract arguments, all optional', () => {
    expect(schema.type).toBe('object');
    expect(Object.keys(schema.properties).sort()).toEqual([...expectedProperties].sort());
    expect(schema.required === undefined || schema.required.length === 0).toBe(true);
  });

  test('uses only the portable keyword subset', () => {
    const serialised = JSON.stringify(schema);
    for (const keyword of FORBIDDEN_KEYWORDS) {
      expect(serialised).not.toContain(`"${keyword}"`);
    }
  });

  test('every property has a description that is non-empty and under 400 characters', () => {
    for (const name of Object.keys(schema.properties)) {
      const description = schema.properties[name].description;
      expect(description && description.length).toBeGreaterThan(10);
      expect((description as string).length).toBeLessThan(400);
    }
  });
});

describe('limits are stated in the property descriptions (E3)', () => {
  const find = (findSchema as unknown as ISchema).properties;
  const show = (showSchema as unknown as ISchema).properties;
  const log = (logSchema as unknown as ISchema).properties;

  test('Find', () => {
    expect(find.locationLabel.description).toContain('up to 60 characters');
    expect(find.locationLabel.description).toContain('near the office');
    expect(find.dateTo.description).toContain('180 days');
  });
  test('Show', () => {
    expect(show.year.description).toContain('three years ago up to this year');
  });
  test('Log', () => {
    expect(log.hours.description).toContain('between 0.5 and 16 in half-hour steps');
    expect(log.date.description).toContain('not in the future');
    expect(log.opportunityId.description).toContain('up to 20 characters');
  });
});
