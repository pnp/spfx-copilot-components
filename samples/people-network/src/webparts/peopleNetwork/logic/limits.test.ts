import { clampPeopleCount, DEFAULT_PEOPLE, MAX_PEOPLE } from "./limits";

describe("people cap", () => {
  it("uses 15 when the value is missing", () => {
    expect(clampPeopleCount(undefined)).toBe(DEFAULT_PEOPLE);
    expect(clampPeopleCount(null)).toBe(15);
    expect(clampPeopleCount("")).toBe(15);
    expect(clampPeopleCount("nope")).toBe(15);
  });

  it("keeps a requested count inside 1 to 30", () => {
    expect(clampPeopleCount(15)).toBe(15);
    expect(clampPeopleCount("15")).toBe(15);
    expect(clampPeopleCount(30)).toBe(MAX_PEOPLE);
    expect(clampPeopleCount(31)).toBe(30);
    expect(clampPeopleCount(100)).toBe(30);
    expect(clampPeopleCount(0)).toBe(1);
    expect(clampPeopleCount(-4)).toBe(1);
    expect(clampPeopleCount(15.9)).toBe(15);
  });
});
