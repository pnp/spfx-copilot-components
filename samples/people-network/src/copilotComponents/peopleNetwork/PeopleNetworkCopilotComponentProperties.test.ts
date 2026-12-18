import toolParameters, { readToolArguments } from "./PeopleNetworkCopilotComponentProperties";

describe("ShowPeopleNetwork arguments", () => {
  it("keeps every argument optional", () => {
    expect(toolParameters.required).toEqual([]);
    expect(toolParameters.properties.peopleCount.type).toBe("string");
    expect(toolParameters.properties.theme.type).toBe("string");
    expect(readToolArguments(undefined)).toEqual({ peopleCount: "", theme: "" });
    expect(readToolArguments({ peopleCount: " 20 ", theme: "globe" })).toEqual({ peopleCount: "20", theme: "globe" });
  });
});
