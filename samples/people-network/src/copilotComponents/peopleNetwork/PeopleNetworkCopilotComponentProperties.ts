/**
 * ShowPeopleNetwork arguments. Every value is an optional string.
 * required is empty so the component can open on the first turn.
 */
const PROPERTY_DESCRIPTIONS: { [name: string]: string } = {
  peopleCount:
    "Optional. How many colleagues to show, from 1 to 30. Omit it to use 15. Do not ask the user for a number first.",
  theme:
    "Optional. midnight, daylight, or globe. Omit it to open Midnight glass. Do not ask the user to pick a look first."
};

export interface IPeopleNetworkToolArguments {
  peopleCount: string;
  theme: string;
}

const properties: { [name: string]: { type: "string"; description: string } } = {
  peopleCount: { type: "string", description: PROPERTY_DESCRIPTIONS.peopleCount },
  theme: { type: "string", description: PROPERTY_DESCRIPTIONS.theme }
};

const toolParameters: {
  type: "object";
  properties: { [name: string]: { type: "string"; description: string } };
  required: string[];
} = {
  type: "object",
  properties,
  required: []
};

export function readToolArguments(input: unknown): IPeopleNetworkToolArguments {
  const record = input && typeof input === "object" ? input as { [name: string]: unknown } : {};
  return {
    peopleCount: readString(record.peopleCount),
    theme: readString(record.theme)
  };
}

function readString(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  const trimmed = value.trim();
  return trimmed.length > 40 ? trimmed.slice(0, 40) : trimmed;
}

export default toolParameters;
