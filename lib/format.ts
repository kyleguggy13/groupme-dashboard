export function compactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: value >= 10000 ? 1 : 0 }).format(value);
}

export function fullNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatRate(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

export function friendlyDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function initialsFor(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

/** Share of the chat a rank represents, e.g. rank 3 of 8 is "Top 38%". */
export function topPercent(rank: number, total: number): number {
  return Math.max(1, Math.round((rank / Math.max(total, 1)) * 100));
}
