import type { GroupHistoryEvent } from "@/lib/types";

/** One group name and how many days it was the group's name. */
export interface NameRankingItem {
  name: string;
  /** Calendar days (in the group's timezone) the name was in place, inside the window. */
  days: number;
  /** How many separate times the name was set, inside the window. */
  stints: number;
  /** Local date (YYYY-MM-DD) the name was last set. */
  lastSet: string;
  /** True when this is the group's name right now. */
  current: boolean;
}

export interface NameRankingOptions {
  /** IANA timezone used to decide which calendar day a rename fell on. */
  timeZone: string;
  /** Today's local date (YYYY-MM-DD). The current name counts up to and including today. */
  today: string;
  /** Inclusive local-date bounds (YYYY-MM-DD) of the selected period; null for no bound. */
  from?: string | null;
  to?: string | null;
}

const DAY_MS = 86_400_000;

/** The calendar date (YYYY-MM-DD) of an instant in a timezone. */
export function localDate(value: string | Date, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function dayNumber(isoDate: string): number {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function isoFromDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Ranks group names by how many days each one was the group's name.
 *
 * A name holds every calendar day from the day it was set up to the day
 * before it was replaced; the replacement day belongs to the new name. A name
 * replaced on the same day it was set counts as 1 day. The current name counts
 * through today. A name used more than once adds up the distinct days of every
 * time it was used (names match ignoring case and extra spaces). Only days
 * inside the selected window count, and names with no days there are left out.
 */
export function rankGroupNames(events: GroupHistoryEvent[], options: NameRankingOptions): NameRankingItem[] {
  const renames = events
    .filter((event) => event.type === "group.name_change" && event.title.trim() !== "")
    .map((event) => ({ name: event.title.trim().replace(/\s+/g, " "), at: new Date(event.date).getTime(), date: event.date }))
    .filter((event) => !Number.isNaN(event.at))
    .sort((a, b) => a.at - b.at);
  if (renames.length === 0) return [];

  const windowStart = options.from ? dayNumber(options.from) : -Infinity;
  const windowEnd = options.to ? dayNumber(options.to) : Infinity;
  const today = dayNumber(options.today);

  const byName = new Map<string, { name: string; days: Set<number>; stints: number; lastSet: number; current: boolean }>();
  renames.forEach((rename, index) => {
    const start = dayNumber(localDate(rename.date, options.timeZone));
    const next = renames[index + 1];
    const end = next ? Math.max(dayNumber(localDate(next.date, options.timeZone)) - 1, start) : Math.max(today, start);
    const from = Math.max(start, windowStart);
    const to = Math.min(end, windowEnd);
    if (from > to) return;

    const key = rename.name.toLocaleLowerCase();
    const entry = byName.get(key) ?? { name: rename.name, days: new Set<number>(), stints: 0, lastSet: start, current: false };
    for (let day = from; day <= to; day += 1) entry.days.add(day);
    entry.stints += 1;
    // Show the spelling it had most recently.
    if (start >= entry.lastSet) {
      entry.lastSet = start;
      entry.name = rename.name;
    }
    if (!next) entry.current = true;
    byName.set(key, entry);
  });

  return [...byName.values()]
    .map((entry) => ({ name: entry.name, days: entry.days.size, stints: entry.stints, lastSet: isoFromDay(entry.lastSet), current: entry.current }))
    .sort((a, b) => b.days - a.days || b.lastSet.localeCompare(a.lastSet) || a.name.localeCompare(b.name));
}
