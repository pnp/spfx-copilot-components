/** Default and hard cap for the colleague list. */

export const DEFAULT_PEOPLE = 15;
export const MAX_PEOPLE = 30;

export function clampPeopleCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return clamp(Math.floor(value));
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return DEFAULT_PEOPLE;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return DEFAULT_PEOPLE;
    }
    return clamp(Math.floor(parsed));
  }
  return DEFAULT_PEOPLE;
}

function clamp(value: number): number {
  if (value < 1) {
    return 1;
  }
  if (value > MAX_PEOPLE) {
    return MAX_PEOPLE;
  }
  return value;
}
