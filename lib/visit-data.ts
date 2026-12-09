import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { MemberRole, Viewer } from "@/lib/types";

export const VISIT_WINDOWS = [7, 30, 90] as const;
export type VisitWindow = (typeof VISIT_WINDOWS)[number];

export interface VisitPage { path: string; visits: number; }
export interface VisitPerson {
  userId: string;
  name: string;
  role: MemberRole;
  sourceMemberId: string | null;
  /** Visits inside the window. */
  visits: number;
  /** Latest visit ever, inside the window or not. */
  lastVisit: string | null;
  topPages: VisitPage[];
}
export interface VisitReport {
  days: number;
  totalVisits: number;
  activePeople: number;
  memberCount: number;
  people: VisitPerson[];
  pages: Array<VisitPage & { people: number }>;
  recent: Array<{ userId: string; name: string; path: string; visitedAt: string }>;
}

/** Reads ?days=, falling back to 30 for anything other than the offered windows. */
export function visitWindow(value: string | undefined): VisitWindow {
  const days = Number(value);
  return (VISIT_WINDOWS as readonly number[]).includes(days) ? (days as VisitWindow) : 30;
}

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/rankings": "Rankings",
  "/rankings/awards": "Awards",
  "/people": "People",
  "/timeline": "Timeline",
  "/recap": "Group Recap",
  "/recap/me": "Personal Recap",
  "/admin": "Settings",
  "/admin/visits": "Visit log",
};

/** A readable name for a logged page path. Profile pages use the GroupMe member's name when known. */
export function pageLabel(path: string, memberNames: ReadonlyMap<string, string> = new Map()): string {
  if (PAGE_NAMES[path]) return PAGE_NAMES[path];
  const profile = /^\/people\/([^/]+)$/.exec(path);
  if (profile) {
    let id = profile[1];
    try { id = decodeURIComponent(id); } catch { /* keep the raw id */ }
    const name = memberNames.get(id);
    return name ? `${name}'s profile` : `Profile ${id}`;
  }
  return path;
}

/** "Dec 9, 8:35 AM" in the group's time zone. */
export function visitTime(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

type RawReport = {
  days: number;
  total_visits: number;
  active_people: number;
  member_count: number;
  people: Array<{ user_id: string; name: string; role: MemberRole; source_member_id: string | null; visits: number; last_visit: string | null; top_pages: VisitPage[] }>;
  pages: Array<{ path: string; visits: number; people: number }>;
  recent: Array<{ user_id: string; name: string; path: string; visited_at: string }>;
};

export function mapVisitReport(raw: RawReport): VisitReport {
  return {
    days: Number(raw.days),
    totalVisits: Number(raw.total_visits),
    activePeople: Number(raw.active_people),
    memberCount: Number(raw.member_count),
    people: (raw.people ?? []).map((row) => ({
      userId: row.user_id,
      name: row.name,
      role: row.role,
      sourceMemberId: row.source_member_id,
      visits: Number(row.visits),
      lastVisit: row.last_visit,
      topPages: (row.top_pages ?? []).map((page) => ({ path: page.path, visits: Number(page.visits) })),
    })),
    pages: (raw.pages ?? []).map((page) => ({ path: page.path, visits: Number(page.visits), people: Number(page.people) })),
    recent: (raw.recent ?? []).map((row) => ({ userId: row.user_id, name: row.name, path: row.path, visitedAt: row.visited_at })),
  };
}

function demoReport(days: number): VisitReport {
  const at = (hoursAgo: number) => new Date(Date.UTC(2026, 11, 9, 14) - hoursAgo * 3_600_000).toISOString();
  return {
    days,
    totalVisits: 23,
    activePeople: 3,
    memberCount: 4,
    people: [
      { userId: "demo-viewer", name: "Alex Morgan", role: "owner", sourceMemberId: "alex", visits: 11, lastVisit: at(1), topPages: [{ path: "/", visits: 5 }, { path: "/rankings", visits: 4 }, { path: "/recap", visits: 2 }] },
      { userId: "user-jordan", name: "Jordan", role: "admin", sourceMemberId: "jordan", visits: 8, lastVisit: at(5), topPages: [{ path: "/recap/me", visits: 4 }, { path: "/people/jordan", visits: 3 }, { path: "/", visits: 1 }] },
      { userId: "user-sam", name: "Sam", role: "member", sourceMemberId: "sam", visits: 4, lastVisit: at(30), topPages: [{ path: "/timeline", visits: 3 }, { path: "/", visits: 1 }] },
      { userId: "user-riley", name: "Riley", role: "member", sourceMemberId: "riley", visits: 0, lastVisit: null, topPages: [] },
    ],
    pages: [{ path: "/", visits: 7, people: 3 }, { path: "/rankings", visits: 4, people: 1 }, { path: "/recap/me", visits: 4, people: 1 }, { path: "/timeline", visits: 3, people: 1 }, { path: "/people/jordan", visits: 3, people: 1 }, { path: "/recap", visits: 2, people: 1 }],
    recent: [
      { userId: "demo-viewer", name: "Alex Morgan", path: "/rankings", visitedAt: at(1) },
      { userId: "user-jordan", name: "Jordan", path: "/recap/me", visitedAt: at(5) },
      { userId: "user-jordan", name: "Jordan", path: "/people/jordan", visitedAt: at(5.1) },
      { userId: "user-sam", name: "Sam", path: "/timeline", visitedAt: at(30) },
    ],
  };
}

/** The owner's visit log for the last `days` days, or null for anyone else. */
export async function getVisitReport(viewer: Viewer, days: number): Promise<VisitReport | null> {
  if (viewer.role !== "owner") return null;
  if (isDemoMode) return demoReport(days);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_page_visit_report", { p_group_id: viewer.groupId, p_days: days });
  if (error) throw new Error(`Could not load the visit log: ${error.message}`);
  return mapVisitReport(data as RawReport);
}
