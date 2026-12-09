/**
 * The daily activity grid: one small square per day, laid out like a GitHub
 * contribution graph. Columns are weeks (Sunday on top), and each square is
 * shaded by how many messages were sent that day.
 */

export interface DailyCount {
  /** Local date in the group's timezone, "YYYY-MM-DD". */
  date: string;
  messages: number;
}

/** 0 is no messages. 1–4 are the quartiles of the days that had messages. */
export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export interface ActivityCell {
  date: string;
  messages: number;
  level: ActivityLevel;
  /** After today, or outside the chosen period: drawn faint, with no count. */
  muted: boolean;
}

export interface ActivityYear {
  year: number;
  /** Week columns, oldest first. Each has 7 slots, Sunday first; null pads the first and last week. */
  weeks: Array<Array<ActivityCell | null>>;
  /** The week column that holds the 1st of each month. */
  months: Array<{ week: number; label: string; short: string }>;
  activeDays: number;
  messages: number;
  busiestDay: DailyCount | null;
}

export interface ActivityGrid {
  /** Newest year first. */
  years: ActivityYear[];
  /** Upper bounds of levels 1–3; level 4 is everything above the last one. */
  thresholds: [number, number, number];
  activeDays: number;
  messages: number;
}

const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayNumber(isoDate: string): number {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function isoFromDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** The value at a fraction of a sorted list, rounded up so small sets still spread out. */
function quantile(sorted: number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1))];
}

/**
 * Quartile bounds of the days that had messages, so a busy group and a quiet
 * member both get the full range of shades.
 */
export function activityThresholds(counts: number[]): [number, number, number] {
  const sorted = counts.filter((value) => value > 0).sort((a, b) => a - b);
  return [quantile(sorted, 0.25), quantile(sorted, 0.5), quantile(sorted, 0.75)];
}

export function activityLevel(messages: number, thresholds: [number, number, number]): ActivityLevel {
  if (messages <= 0) return 0;
  if (messages <= thresholds[0]) return 1;
  if (messages <= thresholds[1]) return 2;
  if (messages <= thresholds[2]) return 3;
  return 4;
}

/**
 * Builds one grid per calendar year in the period, newest first.
 * from and to are "YYYY-MM-DD" (null for all time); today is the group's local date.
 * An all-time grid starts at the first year with messages.
 */
export function buildActivityGrid(days: DailyCount[], options: { from: string | null; to: string | null; today: string }): ActivityGrid {
  const byDate = new Map<string, number>();
  days.forEach((day) => { if (day.messages > 0) byDate.set(day.date.slice(0, 10), (byDate.get(day.date.slice(0, 10)) ?? 0) + day.messages); });

  const today = dayNumber(options.today);
  const dates = [...byDate.keys()].sort();
  const firstYear = Number((options.from ?? dates[0] ?? options.today).slice(0, 4));
  const lastYear = Number((options.to ?? options.today).slice(0, 4));
  const windowStart = options.from ? dayNumber(options.from) : -Infinity;
  const windowEnd = options.to ? dayNumber(options.to) : Infinity;

  const inWindow = [...byDate.entries()].filter(([date]) => {
    const day = dayNumber(date);
    return day >= windowStart && day <= windowEnd && day <= today;
  });
  const thresholds = activityThresholds(inWindow.map(([, count]) => count));

  const years: ActivityYear[] = [];
  for (let year = lastYear; year >= firstYear; year -= 1) {
    const start = Date.UTC(year, 0, 1) / DAY_MS;
    const end = Date.UTC(year, 11, 31) / DAY_MS;
    // Day 0 (Jan 1, 1970) was a Thursday, so Sunday is (day + 4) % 7 === 0.
    const lead = (start + 4) % 7;
    const weeks: ActivityYear["weeks"] = [];
    const months: ActivityYear["months"] = [];
    let activeDays = 0;
    let messages = 0;
    let busiestDay: DailyCount | null = null;

    for (let slot = 0; slot < lead + (end - start + 1); slot += 1) {
      const week = Math.floor(slot / 7);
      if (!weeks[week]) weeks[week] = [];
      const day = start + slot - lead;
      if (day < start) { weeks[week].push(null); continue; }
      const date = isoFromDay(day);
      if (date.endsWith("-01")) months.push({ week, label: MONTHS[Number(date.slice(5, 7)) - 1].charAt(0), short: MONTHS[Number(date.slice(5, 7)) - 1] });
      const muted = day > today || day < windowStart || day > windowEnd;
      const count = muted ? 0 : byDate.get(date) ?? 0;
      if (count > 0) {
        activeDays += 1;
        messages += count;
        if (!busiestDay || count > busiestDay.messages) busiestDay = { date, messages: count };
      }
      weeks[week].push({ date, messages: count, level: activityLevel(count, thresholds), muted });
    }
    const last = weeks[weeks.length - 1];
    while (last.length < 7) last.push(null);
    years.push({ year, weeks, months, activeDays, messages, busiestDay });
  }

  return {
    years,
    thresholds,
    activeDays: years.reduce((sum, item) => sum + item.activeDays, 0),
    messages: years.reduce((sum, item) => sum + item.messages, 0),
  };
}

/** What each shade stands for, for the legend: "1–4 messages", "12+ messages". */
export function levelRanges(thresholds: [number, number, number]): string[] {
  const plural = (low: number, high: number) => `${low === high ? low : `${low}–${high}`} ${high === 1 ? "message" : "messages"}`;
  const [a, b, c] = thresholds;
  const ranges = ["No messages"];
  ranges.push(a > 0 ? plural(1, a) : "Some messages");
  ranges.push(b > a ? plural(a + 1, b) : ranges[1]);
  ranges.push(c > b ? plural(b + 1, c) : ranges[2]);
  ranges.push(c > 0 ? `${c + 1}+ messages` : ranges[3]);
  return ranges;
}
