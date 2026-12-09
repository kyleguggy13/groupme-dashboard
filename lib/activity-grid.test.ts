import { describe, expect, it } from "vitest";
import { activityLevel, activityThresholds, buildActivityGrid, levelRanges } from "@/lib/activity-grid";

describe("activityThresholds", () => {
  it("splits the days with messages into quartiles and ignores empty days", () => {
    expect(activityThresholds([0, 1, 2, 3, 4, 5, 6, 7, 8])).toEqual([2, 4, 6]);
  });

  it("returns zeros when nothing was sent", () => {
    expect(activityThresholds([])).toEqual([0, 0, 0]);
  });
});

describe("activityLevel", () => {
  it("maps counts onto the five shades", () => {
    const thresholds: [number, number, number] = [2, 4, 6];
    expect([0, 1, 2, 3, 5, 6, 7, 99].map((count) => activityLevel(count, thresholds))).toEqual([0, 1, 1, 2, 3, 3, 4, 4]);
  });
});

describe("buildActivityGrid", () => {
  const days = [
    { date: "2026-01-01", messages: 3 },
    { date: "2026-03-04", messages: 40 },
    { date: "2026-12-31", messages: 5 },
    { date: "2025-06-15", messages: 9 },
  ];

  it("lays a year out in Sunday-first weeks", () => {
    const grid = buildActivityGrid(days, { from: "2026-01-01", to: "2026-12-31", today: "2026-12-31" });
    expect(grid.years.map((year) => year.year)).toEqual([2026]);
    const [year] = grid.years;
    // Jan 1, 2026 was a Thursday: four blank slots lead the first week.
    expect(year.weeks[0].slice(0, 4)).toEqual([null, null, null, null]);
    expect(year.weeks[0][4]?.date).toBe("2026-01-01");
    expect(year.weeks.every((week) => week.length === 7)).toBe(true);
    expect(year.weeks.flat().filter(Boolean)).toHaveLength(365);
    expect(year.months.map((month) => month.label).join("")).toBe("JFMAMJJASOND");
    expect(year.months[0].week).toBe(0);
    expect(year.activeDays).toBe(3);
    expect(year.messages).toBe(48);
    expect(year.busiestDay).toEqual({ date: "2026-03-04", messages: 40 });
  });

  it("mutes days after today and leaves them uncounted", () => {
    const grid = buildActivityGrid(days, { from: "2026-01-01", to: "2026-12-31", today: "2026-12-09" });
    const cells = grid.years[0].weeks.flat();
    expect(cells.find((cell) => cell?.date === "2026-12-31")).toMatchObject({ muted: true, messages: 0, level: 0 });
    expect(grid.years[0].activeDays).toBe(2);
  });

  it("gives all time one grid per year from the first message, newest first", () => {
    const grid = buildActivityGrid(days, { from: null, to: null, today: "2026-12-31" });
    expect(grid.years.map((year) => year.year)).toEqual([2026, 2025]);
    expect(grid.activeDays).toBe(4);
    expect(grid.messages).toBe(57);
  });

  it("mutes days outside a custom range", () => {
    const grid = buildActivityGrid(days, { from: "2026-02-01", to: "2026-03-31", today: "2026-12-31" });
    const cells = grid.years[0].weeks.flat();
    expect(cells.find((cell) => cell?.date === "2026-01-01")?.muted).toBe(true);
    expect(cells.find((cell) => cell?.date === "2026-03-04")?.muted).toBe(false);
    expect(grid.activeDays).toBe(1);
  });
});

describe("levelRanges", () => {
  it("describes each shade", () => {
    expect(levelRanges([2, 4, 6])).toEqual(["No messages", "1–2 messages", "3–4 messages", "5–6 messages", "7+ messages"]);
    expect(levelRanges([1, 1, 1])[1]).toBe("1 message");
  });
});
