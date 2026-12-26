import { describe, expect, it } from "vitest";
import { addDays, bratislavaDate, daysBetween, isIsoDate, isoWeekday } from "./dates";

describe("dates", () => {
  it("crosses months, years and daylight saving changes", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(daysBetween("2026-12-28", "2027-01-04")).toBe(7);
  });
  it("knows the day of the week", () => {
    expect(isoWeekday("2026-12-28")).toBe(1);
    expect(isoWeekday("2027-01-03")).toBe(7);
  });
  it("midnight follows Bratislava, in winter and in summer", () => {
    expect(bratislavaDate(new Date("2026-12-27T22:59:59Z"))).toBe("2026-12-27");
    expect(bratislavaDate(new Date("2026-12-27T23:00:00Z"))).toBe("2026-12-28");
    expect(bratislavaDate(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
  it("rejects a date that does not exist", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-02-28")).toBe(true);
  });
});
