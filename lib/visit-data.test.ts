import { describe, expect, it } from "vitest";
import { mapVisitReport, pageLabel, visitTime, visitWindow } from "@/lib/visit-data";

describe("pageLabel", () => {
  it("names the dashboard pages", () => {
    expect(pageLabel("/")).toBe("Home");
    expect(pageLabel("/rankings/awards")).toBe("Awards");
    expect(pageLabel("/recap/me")).toBe("Personal Recap");
  });

  it("uses the GroupMe name for profile pages", () => {
    expect(pageLabel("/people/42", new Map([["42", "Sam"]]))).toBe("Sam's profile");
    expect(pageLabel("/people/99")).toBe("Profile 99");
  });

  it("falls back to the path for anything else", () => {
    expect(pageLabel("/something/new")).toBe("/something/new");
  });
});

describe("visitWindow", () => {
  it("accepts the offered windows and defaults to 30 days", () => {
    expect(visitWindow("7")).toBe(7);
    expect(visitWindow("90")).toBe(90);
    expect(visitWindow("12")).toBe(30);
    expect(visitWindow(undefined)).toBe(30);
  });
});

describe("visitTime", () => {
  it("shows the time in the group's time zone", () => {
    expect(visitTime("2026-12-09T13:35:00Z", "America/New_York")).toBe("Dec 9, 8:35 AM");
  });
});

describe("mapVisitReport", () => {
  it("maps the database report, including people with no visits", () => {
    const report = mapVisitReport({
      days: 30, total_visits: 3, active_people: 1, member_count: 2,
      people: [
        { user_id: "u1", name: "Kyle", role: "owner", source_member_id: "gm1", visits: 3, last_visit: "2026-12-09T13:35:00Z", top_pages: [{ path: "/", visits: 2 }] },
        { user_id: "u2", name: "Sam", role: "member", source_member_id: null, visits: 0, last_visit: null, top_pages: [] },
      ],
      pages: [{ path: "/", visits: 2, people: 1 }],
      recent: [{ user_id: "u1", name: "Kyle", path: "/", visited_at: "2026-12-09T13:35:00Z" }],
    });
    expect(report.people[1]).toMatchObject({ name: "Sam", visits: 0, lastVisit: null, topPages: [] });
    expect(report.recent[0]).toEqual({ userId: "u1", name: "Kyle", path: "/", visitedAt: "2026-12-09T13:35:00Z" });
  });
});
