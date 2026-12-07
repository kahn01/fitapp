import { afterEach, describe, expect, it, vi } from "vitest";
import { readLogDate, shiftDate, toLocalDate } from "../dates";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("date helpers", () => {
  it("formats a local calendar date", () => {
    expect(toLocalDate(new Date(2026, 11, 7, 23, 59))).toBe("2026-12-07");
  });

  it("shifts across month and year boundaries", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("falls back to today when there is no browser URL", () => {
    expect(readLogDate()).toBe(toLocalDate(new Date()));
  });

  it("accepts a valid past date from the URL", () => {
    vi.stubGlobal("window", { location: { search: "?date=2026-12-01" } });
    expect(readLogDate()).toBe("2026-12-01");
  });

  it("rejects impossible and future dates", () => {
    vi.stubGlobal("window", { location: { search: "?date=2026-02-31" } });
    expect(readLogDate()).toBe(toLocalDate(new Date()));
    vi.stubGlobal("window", { location: { search: "?date=2999-01-01" } });
    expect(readLogDate()).toBe(toLocalDate(new Date()));
  });
});
