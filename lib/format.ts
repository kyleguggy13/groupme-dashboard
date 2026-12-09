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

/**
 * GroupMe's plain like is stored as a reaction with type "emoji" and no emoji code,
 * so older imports keyed it as "emoji". Show it as "Like".
 */
export const PLAIN_LIKE_LABEL = "Like";
export function reactionLabel(key: string): string {
  return key === "emoji" ? PLAIN_LIKE_LABEL : key;
}

/** True for the stored keys of a plain like ("Like", or "emoji" in older imports). */
export function isPlainLike(key: string): boolean {
  return reactionLabel(key) === PLAIN_LIKE_LABEL;
}

/** Re-keys a reaction count map with display labels, merging any keys that map to the same label. */
export function labelReactions(counts: Record<string, number>): Record<string, number> {
  return Object.entries(counts).reduce<Record<string, number>>((labeled, [key, count]) => {
    const label = reactionLabel(key);
    labeled[label] = (labeled[label] ?? 0) + Number(count);
    return labeled;
  }, {});
}

/**
 * Emoji reactions only. Plain likes are counted on their own (likes, Most loved and so on),
 * and they outnumber every emoji, so they would crowd out the reaction mix and top reaction.
 */
export function emojiReactions(counts: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(labelReactions(counts)).filter(([label]) => !isPlainLike(label)));
}

/** The most used emoji reaction in a count map, or null when there are none. */
export function topEmojiReaction(counts: Record<string, number>): string | null {
  return Object.entries(emojiReactions(counts)).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}
