import { WINDOWS_TO_IANA } from "../data/windowsTimeZones";
import {
  clockPhrase,
  formatOffset,
  isWithinWorkingHours,
  localTime,
  partOfDay,
  parseClock,
  toIana,
  workingHoursBadge
} from "./time";
import { type IWorkingHours } from "../model";

const EASTERN: IWorkingHours = {
  startMinutes: 9 * 60,
  endMinutes: 17 * 60,
  days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  estimated: false
};

describe("time zones and local time", () => {
  it("maps Windows zone ids to IANA zones Intl accepts", () => {
    Object.keys(WINDOWS_TO_IANA).forEach((key) => {
      const iana = toIana(key);
      expect(iana).toBe(WINDOWS_TO_IANA[key]);
    });
    expect(toIana("Eastern Standard Time")).toBe("America/New_York");
    expect(toIana("GMT Standard Time")).toBe("Europe/London");
    expect(toIana("W. Europe Standard Time")).toBe("Europe/Berlin");
    expect(toIana("Asia/Tokyo")).toBe("Asia/Tokyo");
    expect(toIana("Not A Zone")).toBeUndefined();
  });

  it("keeps the Windows zone on daylight saving time instead of a fixed offset", () => {
    const summer = localTime(new Date("2026-07-15T16:00:00Z"), toIana("Eastern Standard Time") || "");
    const winter = localTime(new Date("2026-01-15T16:00:00Z"), toIana("Eastern Standard Time") || "");
    expect(summer.hour).toBe(12);
    expect(summer.offsetMinutes).toBe(-240);
    expect(summer.offsetLabel).toBe("UTC-4");
    expect(winter.hour).toBe(11);
    expect(winter.offsetMinutes).toBe(-300);
    expect(winter.offsetLabel).toBe("UTC-5");
  });

  it("handles the US spring-forward and fall-back edges", () => {
    const zone = "America/New_York";
    const beforeSpring = localTime(new Date("2026-03-08T06:30:00Z"), zone);
    const afterSpring = localTime(new Date("2026-03-08T07:30:00Z"), zone);
    expect(beforeSpring.hour).toBe(1);
    expect(beforeSpring.minute).toBe(30);
    expect(beforeSpring.offsetMinutes).toBe(-300);
    expect(afterSpring.hour).toBe(3);
    expect(afterSpring.minute).toBe(30);
    expect(afterSpring.offsetMinutes).toBe(-240);

    const beforeFall = localTime(new Date("2026-11-01T05:30:00Z"), zone);
    const afterFall = localTime(new Date("2026-11-01T06:30:00Z"), zone);
    expect(beforeFall.hour).toBe(1);
    expect(beforeFall.minute).toBe(30);
    expect(beforeFall.offsetMinutes).toBe(-240);
    expect(afterFall.hour).toBe(1);
    expect(afterFall.minute).toBe(30);
    expect(afterFall.offsetMinutes).toBe(-300);
  });

  it("handles the Europe/Stockholm daylight saving edges", () => {
    const zone = "Europe/Stockholm";
    const before = localTime(new Date("2026-03-29T00:30:00Z"), zone);
    const after = localTime(new Date("2026-03-29T01:30:00Z"), zone);
    expect(before.offsetMinutes).toBe(60);
    expect(before.hour).toBe(1);
    expect(after.offsetMinutes).toBe(120);
    expect(after.hour).toBe(3);

    const beforeEnd = localTime(new Date("2026-10-25T00:30:00Z"), zone);
    const afterEnd = localTime(new Date("2026-10-25T01:30:00Z"), zone);
    expect(beforeEnd.offsetMinutes).toBe(120);
    expect(afterEnd.offsetMinutes).toBe(60);
    expect(formatOffset(330)).toBe("UTC+5:30");
    expect(formatOffset(0)).toBe("UTC");
  });

  it("calculates working hours in the local zone, including weekends", () => {
    const zone = "America/New_York";
    expect(isWithinWorkingHours(new Date("2026-06-15T14:00:00Z"), zone, EASTERN)).toBe(true);
    expect(isWithinWorkingHours(new Date("2026-06-15T22:00:00Z"), zone, EASTERN)).toBe(false);
    expect(isWithinWorkingHours(new Date("2026-06-13T14:00:00Z"), zone, EASTERN)).toBe(false);
    expect(isWithinWorkingHours(new Date("2026-01-15T15:00:00Z"), zone, EASTERN)).toBe(true);
    expect(isWithinWorkingHours(new Date("2026-03-08T13:30:00Z"), zone, EASTERN)).toBe(false);
    expect(isWithinWorkingHours(new Date("2026-03-09T13:30:00Z"), zone, EASTERN)).toBe(true);
    expect(isWithinWorkingHours(new Date("2026-03-09T12:30:00Z"), zone, EASTERN)).toBe(false);
  });

  it("names the part of day and parses a Graph clock", () => {
    expect(partOfDay(9)).toBe("morning");
    expect(partOfDay(13)).toBe("afternoon");
    expect(partOfDay(18)).toBe("evening");
    expect(partOfDay(22)).toBe("night");
    expect(parseClock("08:00:00.0000000")).toBe(480);
    expect(parseClock("17:30:00")).toBe(17 * 60 + 30);
    const local = localTime(new Date("2026-06-15T12:14:00Z"), "Europe/London");
    expect(clockPhrase(local)).toBe("It's 13:14, afternoon");
    expect(workingHoursBadge(true, false)).toBe("Working hours");
    expect(workingHoursBadge(false, true)).toBe("Estimated, outside hours");
  });

  it("treats an overnight shift as working hours across midnight", () => {
    const hours: IWorkingHours = {
      startMinutes: 22 * 60,
      endMinutes: 6 * 60,
      days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      estimated: false
    };
    expect(isWithinWorkingHours(new Date("2026-06-15T22:30:00Z"), "UTC", hours)).toBe(true);
    expect(isWithinWorkingHours(new Date("2026-06-16T05:00:00Z"), "UTC", hours)).toBe(true);
    expect(isWithinWorkingHours(new Date("2026-06-15T12:00:00Z"), "UTC", hours)).toBe(false);
  });
});
