import { describe, expect, it } from "vitest";
import { localDate, rankGroupNames } from "@/lib/name-ranking";
import type { GroupHistoryEvent } from "@/lib/types";

const rename = (id: string, date: string, title: string): GroupHistoryEvent => ({ id, date, type: "group.name_change", title });
const NY = { timeZone: "America/New_York", today: "2026-03-20" };

describe("localDate", () => {
  it("uses the group's timezone", () => {
    expect(localDate("2026-03-02T03:30:00Z", "America/New_York")).toBe("2026-03-01");
    expect(localDate("2026-03-02T03:30:00Z", "UTC")).toBe("2026-03-02");
  });
});

describe("rankGroupNames", () => {
  it("gives the replacement day to the new name and counts the current name through today", () => {
    const ranking = rankGroupNames([
      rename("a", "2026-03-01T15:00:00Z", "First"),
      rename("b", "2026-03-11T15:00:00Z", "Second"),
    ], NY);
    expect(ranking).toEqual([
      { name: "Second", days: 10, stints: 1, lastSet: "2026-03-11", current: true },
      { name: "First", days: 10, stints: 1, lastSet: "2026-03-01", current: false },
    ]);
  });

  it("counts a name changed the same day it was set as 1 day", () => {
    const ranking = rankGroupNames([
      rename("a", "2026-03-01T15:00:00Z", "Quick"),
      rename("b", "2026-03-01T18:00:00Z", "Stayed"),
      rename("c", "2026-03-05T15:00:00Z", "Now"),
    ], NY);
    expect(ranking.find((item) => item.name === "Quick")?.days).toBe(1);
    expect(ranking.find((item) => item.name === "Stayed")?.days).toBe(4);
  });

  it("adds up a name used more than once, ignoring case, without counting a day twice", () => {
    const ranking = rankGroupNames([
      rename("a", "2026-03-01T15:00:00Z", "Camp"),
      rename("b", "2026-03-01T16:00:00Z", "Other"),
      rename("c", "2026-03-01T17:00:00Z", "camp"),
      rename("d", "2026-03-04T15:00:00Z", "Later"),
      rename("e", "2026-03-10T15:00:00Z", "CAMP"),
      rename("f", "2026-03-12T15:00:00Z", "End"),
    ], NY);
    const camp = ranking.find((item) => item.name.toLowerCase() === "camp");
    expect(camp).toMatchObject({ name: "CAMP", days: 5, stints: 3, lastSet: "2026-03-10" });
  });

  it("only counts days inside the selected window", () => {
    const events = [rename("a", "2025-12-20T15:00:00Z", "Holiday"), rename("b", "2026-01-05T15:00:00Z", "New Year")];
    expect(rankGroupNames(events, { ...NY, from: "2026-01-01", to: "2026-12-31" })).toEqual([
      { name: "New Year", days: 75, stints: 1, lastSet: "2026-01-05", current: true },
      { name: "Holiday", days: 4, stints: 1, lastSet: "2025-12-20", current: false },
    ]);
    expect(rankGroupNames(events, { ...NY, from: "2025-01-01", to: "2025-12-31" })).toEqual([
      { name: "Holiday", days: 12, stints: 1, lastSet: "2025-12-20", current: false },
    ]);
  });

  it("ignores description changes and blank names", () => {
    const ranking = rankGroupNames([
      { id: "t", date: "2026-03-01T15:00:00Z", type: "group.topic_change", title: "A description" },
      rename("blank", "2026-03-02T15:00:00Z", "  "),
    ], NY);
    expect(ranking).toEqual([]);
  });
});
