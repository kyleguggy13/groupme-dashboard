export interface DateWindow {
  from: string | null;
  to: string | null;
  /** Long label, e.g. "2026 recap", "All-time recap", "Custom recap". */
  label: string;
  /** Compact label for the period chip and hero title, e.g. "2026", "All time", "Mar 1 – Jun 30, 2025". */
  shortLabel: string;
}

/** What the URL asks for, before the available years are known. */
export type PeriodRequest =
  | { kind: "latest" }
  | { kind: "all" }
  | { kind: "year"; year: number }
  | { kind: "custom"; from: string; to: string };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidCustomRange(from?: string | null, to?: string | null): boolean {
  return Boolean(from && to && ISO_DATE.test(from) && ISO_DATE.test(to) && !Number.isNaN(Date.parse(from)) && !Number.isNaN(Date.parse(to)) && from <= to);
}

export function parsePeriod(period?: string | null, customFrom?: string | null, customTo?: string | null): PeriodRequest {
  if (period === "all") return { kind: "all" };
  if (period === "custom" && isValidCustomRange(customFrom, customTo)) return { kind: "custom", from: customFrom!, to: customTo! };
  const year = Number(period);
  if (period && /^\d{4}$/.test(period) && Number.isInteger(year)) return { kind: "year", year };
  return { kind: "latest" };
}

function utcDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** "Mar 1 – Jun 30, 2025", or "Dec 1, 2024 – Jan 31, 2025" across years. */
export function formatDateRange(from: string, to: string): string {
  const start = utcDate(from);
  const end = utcDate(to);
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const dayYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${(sameYear ? day : dayYear).format(start)} – ${dayYear.format(end)}`;
}

export function yearWindow(year: number): DateWindow {
  return { from: `${year}-01-01`, to: `${year}-12-31T23:59:59.999`, label: `${year} recap`, shortLabel: String(year) };
}

/**
 * The window for a request. Returns null for "latest", which needs the newest
 * available year: get_dashboard resolves that in SQL.
 */
export function requestWindow(request: PeriodRequest): DateWindow | null {
  switch (request.kind) {
    case "all":
      return { from: null, to: null, label: "All-time recap", shortLabel: "All time" };
    case "custom":
      return { from: `${request.from}T00:00:00`, to: `${request.to}T23:59:59.999`, label: "Custom recap", shortLabel: formatDateRange(request.from, request.to) };
    case "year":
      return yearWindow(request.year);
    case "latest":
      return null;
  }
}

/** Resolves a period when the available years are already known (demo mode, the period chip). */
export function resolvePeriod(period: string | undefined | null, years: number[], customFrom?: string | null, customTo?: string | null): DateWindow {
  const request = parsePeriod(period, customFrom, customTo);
  const latest = years[0] ?? new Date().getFullYear();
  if (request.kind === "year" && !years.includes(request.year)) return yearWindow(latest);
  return requestWindow(request) ?? yearWindow(latest);
}
