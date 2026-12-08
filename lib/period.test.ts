import { describe, expect, it } from "vitest";
import { formatDateRange, isValidCustomRange, parsePeriod, requestWindow, resolvePeriod } from "@/lib/period";

describe("resolvePeriod", () => {
  const years = [2026, 2025, 2024];
  it("defaults to the latest available year", () => {
    expect(resolvePeriod(undefined, years)).toMatchObject({ label: "2026 recap", shortLabel: "2026" });
  });
  it("supports all time", () => {
    expect(resolvePeriod("all", years)).toEqual({ from: null, to: null, label: "All-time recap", shortLabel: "All time" });
  });
  it("falls back to the latest year for a year without data", () => {
    expect(resolvePeriod("2019", years).label).toBe("2026 recap");
  });
  it("accepts a valid custom range and rejects a reversed range", () => {
    expect(resolvePeriod("custom", years, "2025-02-01", "2025-03-01")).toMatchObject({ label: "Custom recap", shortLabel: "Feb 1 – Mar 1, 2025" });
    expect(resolvePeriod("custom", years, "2025-04-01", "2025-03-01").label).toBe("2026 recap");
  });
});

describe("parsePeriod and requestWindow", () => {
  it("leaves the latest year to the database", () => {
    expect(parsePeriod(undefined)).toEqual({ kind: "latest" });
    expect(parsePeriod("latest")).toEqual({ kind: "latest" });
    expect(parsePeriod("nonsense")).toEqual({ kind: "latest" });
    expect(requestWindow({ kind: "latest" })).toBeNull();
  });
  it("builds a year window without knowing the available years", () => {
    expect(requestWindow(parsePeriod("2025"))).toEqual({ from: "2025-01-01", to: "2025-12-31T23:59:59.999", label: "2025 recap", shortLabel: "2025" });
  });
  it("builds an inclusive custom window", () => {
    expect(requestWindow(parsePeriod("custom", "2025-03-01", "2025-06-30"))).toMatchObject({ from: "2025-03-01T00:00:00", to: "2025-06-30T23:59:59.999" });
  });
});

describe("custom ranges", () => {
  it("validates ISO dates in order", () => {
    expect(isValidCustomRange("2025-01-01", "2025-01-01")).toBe(true);
    expect(isValidCustomRange("2025-02-01", "2025-01-01")).toBe(false);
    expect(isValidCustomRange("2025-1-1", "2025-02-01")).toBe(false);
    expect(isValidCustomRange(null, "2025-02-01")).toBe(false);
  });
  it("formats ranges within and across years", () => {
    expect(formatDateRange("2025-03-01", "2025-06-30")).toBe("Mar 1 – Jun 30, 2025");
    expect(formatDateRange("2024-12-01", "2025-01-31")).toBe("Dec 1, 2024 – Jan 31, 2025");
  });
});
