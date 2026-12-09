import { compactNumber, fullNumber } from "@/lib/format";
import type { GroupRecap, RecapMember } from "@/lib/types";

export type RecapTone = "violet" | "coral" | "mint" | "yellow" | "blue" | "ink";

type SlideBase = { id: string; tone: RecapTone; /** Announced to screen readers and shown in the grid. */ title: string };
type Award = { member: RecapMember; detail: string };

export type RecapSlide = SlideBase & (
  | { kind: "intro"; groupName: string; periodLabel: string }
  | { kind: "messages"; messages: number; activeDays: number; members: number; growth: number | null; previousLabel: string | null }
  | { kind: "months"; months: Array<{ label: string; messages: number }>; peak: { label: string; messages: number } }
  | { kind: "busiest-day"; label: string; messages: number; timesAverage: number | null }
  | { kind: "rhythm"; hours: number[]; peakHour: string; weekdays: Array<{ label: string; messages: number }>; topWeekday: string }
  | { kind: "streak"; days: number; range: string }
  | { kind: "owls"; nightOwl: Award | null; earlyBird: Award | null }
  | { kind: "mvps"; podium: Array<{ member: RecapMember; messages: number }>; mostLoved: Award | null }
  | { kind: "top-message"; member: RecapMember; date: string; likes: number; hint: string; runnersUp: Array<{ member: RecapMember; likes: number }> }
  /** likes is plain likes; total and reactions are emoji reactions only. */
  | { kind: "reactions"; likes: number; total: number; reactions: Array<{ label: string; count: number; share: number }> }
  | { kind: "media"; photos: number; videos: number; photographer: Award | null }
  | { kind: "words"; words: number; comparison: string; wordsmith: Award | null }
  | { kind: "fans"; biggestFan: { fan: RecapMember; idol: RecapMember; likes: number } | null; bestDuo: { a: RecapMember; b: RecapMember; likes: number } | null }
  | { kind: "conversation"; mostMentioned: Award | null; mostRepliedTo: Award | null }
  | { kind: "eras"; eras: Array<{ name: string; date: string; actor: string | null }> }
  | { kind: "unlock" }
  | { kind: "outro"; groupName: string; periodLabel: string; stats: Array<{ label: string; value: string }>; topPoster: RecapMember | null }
);

export type RecapSlideKind = RecapSlide["kind"];

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NOVEL_WORDS = 90_000;
const PAGE_WORDS = 275;

function utc(date: string): Date {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDay(date: string, withYear = false): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(utc(date));
}

function formatMonth(date: string, withYear: boolean): string {
  return new Intl.DateTimeFormat("en-US", { month: withYear ? "short" : "long", ...(withYear ? { year: "2-digit" } : {}), timeZone: "UTC" }).format(utc(date));
}

export function formatHour(hour: number): string {
  if (hour === 0) return "midnight";
  if (hour === 12) return "noon";
  return `${hour % 12} ${hour < 12 ? "AM" : "PM"}`;
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function argmax(values: number[]): number {
  return values.reduce((best, value, index) => (value > values[best] ? index : best), 0);
}

/** "That's about 4.6 novels" or, for smaller groups, a page count. */
export function wordComparison(words: number): string {
  if (words >= NOVEL_WORDS) {
    const novels = words / NOVEL_WORDS;
    return `That's about ${novels >= 10 ? Math.round(novels) : novels.toFixed(1)} novels.`;
  }
  const pages = Math.max(1, Math.round(words / PAGE_WORDS));
  return `That's about ${fullNumber(pages)} ${pages === 1 ? "page" : "pages"} of a novel.`;
}

function lengthHint(words: number, attachmentTypes: string[]): string {
  const hasPhoto = attachmentTypes.includes("image") || attachmentTypes.includes("linked_image");
  const hasVideo = attachmentTypes.includes("video");
  const media = hasVideo ? "a video" : hasPhoto ? "a photo" : null;
  if (media && words === 0) return `Just ${media}. No words needed.`;
  if (words === 0) return "No words needed.";
  const length = words <= 3 ? `Only ${words} ${words === 1 ? "word" : "words"}` : words <= 15 ? `${words} words` : `A ${words}-word essay`;
  return media ? `${length}, plus ${media}.` : `${length}.`;
}

export interface RecapSlideOptions {
  groupName: string;
  /** Owners and admins see a nudge to re-import when the snapshot predates the extra fields. */
  canImport: boolean;
}

/**
 * Turns a recap into the ordered story. Slides without enough data are left
 * out, so a quiet group or an old import still gets a coherent story.
 */
export function buildRecapSlides(recap: GroupRecap, { groupName, canImport }: RecapSlideOptions): RecapSlide[] {
  const slides: RecapSlide[] = [];
  const { totals } = recap;
  const periodLabel = recap.periodLabel;
  const extended = recap.metricsVersion >= 2;
  const multiYear = recap.periodKind !== "year";

  slides.push({ id: "intro", kind: "intro", tone: "violet", title: `${groupName}: ${periodLabel} Recap`, groupName, periodLabel });

  const growth = recap.previousTotals && recap.previousTotals.messages > 0 ? (totals.messages - recap.previousTotals.messages) / recap.previousTotals.messages : null;
  slides.push({
    id: "messages", kind: "messages", tone: "coral",
    title: `${fullNumber(totals.messages)} messages`,
    messages: totals.messages, activeDays: totals.activeDays, members: totals.members,
    growth, previousLabel: growth !== null && recap.year ? String(recap.year - 1) : null,
  });

  if (recap.byMonth.length >= 2) {
    const months = recap.byMonth.map((row) => ({ label: formatMonth(row.month, multiYear), messages: row.messages }));
    const peak = months[argmax(months.map((row) => row.messages))];
    slides.push({ id: "months", kind: "months", tone: "yellow", title: `Busiest month: ${peak.label}`, months, peak });
  }

  if (recap.busiestDay && recap.busiestDay.messages > 0) {
    const average = totals.activeDays > 0 ? totals.messages / totals.activeDays : 0;
    const timesAverage = average > 0 ? Math.round((recap.busiestDay.messages / average) * 10) / 10 : null;
    slides.push({ id: "busiest-day", kind: "busiest-day", tone: "blue", title: `Busiest day: ${formatDay(recap.busiestDay.date, true)}`, label: formatDay(recap.busiestDay.date, true), messages: recap.busiestDay.messages, timesAverage: timesAverage && timesAverage >= 1.5 ? timesAverage : null });
  }

  if (totals.messages > 0) {
    const peakHour = formatHour(argmax(recap.byHour));
    const topWeekday = WEEKDAYS[argmax(recap.byWeekday)];
    slides.push({
      id: "rhythm", kind: "rhythm", tone: "ink", title: `Peak hour: ${peakHour}`,
      hours: recap.byHour, peakHour,
      weekdays: recap.byWeekday.map((messages, index) => ({ label: WEEKDAYS[index].slice(0, 3), messages })),
      topWeekday,
    });
  }

  if (recap.longestStreak && recap.longestStreak.days >= 3) {
    const { start, end, days } = recap.longestStreak;
    slides.push({ id: "streak", kind: "streak", tone: "mint", title: `${days}-day streak`, days, range: `${formatDay(start, multiYear)} – ${formatDay(end, multiYear)}` });
  }

  if (recap.nightOwl || recap.earlyBird) {
    slides.push({
      id: "owls", kind: "owls", tone: "ink", title: "Night owls and early birds",
      nightOwl: recap.nightOwl ? { member: recap.nightOwl.member, detail: `${percent(recap.nightOwl.share)} of their messages after midnight` } : null,
      earlyBird: recap.earlyBird ? { member: recap.earlyBird.member, detail: `${percent(recap.earlyBird.share)} of their messages before 8 AM` } : null,
    });
  }

  if (recap.topPosters.length > 0) {
    slides.push({
      id: "mvps", kind: "mvps", tone: "violet", title: `MVP: ${recap.topPosters[0].member.name}`,
      podium: recap.topPosters.map((row) => ({ member: row.member, messages: row.messages })),
      mostLoved: recap.mostLoved ? { member: recap.mostLoved.member, detail: `${recap.mostLoved.rate.toFixed(2)} likes per message` } : null,
    });
  }

  const [top, ...runnersUp] = recap.topMessages;
  if (top) {
    slides.push({
      id: "top-message", kind: "top-message", tone: "coral", title: `Most-liked message, by ${top.member.name}`,
      member: top.member, date: formatDay(top.date, multiYear), likes: top.likes,
      hint: extended ? lengthHint(top.words, top.attachmentTypes) : "What did it say? You had to be there.",
      runnersUp: runnersUp.map((row) => ({ member: row.member, likes: row.likes })),
    });
  }

  // Plain likes lead the slide, then the go-to emoji reaction. Either half can stand alone.
  const hasEmoji = recap.topReactions.length > 0 && totals.reactions > 0;
  if (hasEmoji || totals.plainLikes > 0) {
    slides.push({
      id: "reactions", kind: "reactions", tone: "yellow",
      title: [totals.plainLikes > 0 ? `${fullNumber(totals.plainLikes)} likes` : null, hasEmoji ? `Top reaction: ${recap.topReactions[0].label}` : null].filter(Boolean).join(". "),
      likes: totals.plainLikes,
      total: hasEmoji ? totals.reactions : 0,
      reactions: hasEmoji ? recap.topReactions.slice(0, 5).map((row) => ({ ...row, share: row.count / totals.reactions })) : [],
    });
  }

  if (extended && totals.photos + totals.videos > 0) {
    slides.push({
      id: "media", kind: "media", tone: "blue", title: `${fullNumber(totals.photos)} photos and ${fullNumber(totals.videos)} videos`,
      photos: totals.photos, videos: totals.videos,
      photographer: recap.photographer ? { member: recap.photographer.member, detail: `${fullNumber(recap.photographer.count)} photos and videos` } : null,
    });
  }

  if (extended && totals.words > 0) {
    slides.push({
      id: "words", kind: "words", tone: "mint", title: `${compactNumber(totals.words)} words`,
      words: totals.words, comparison: wordComparison(totals.words),
      wordsmith: recap.wordsmith ? { member: recap.wordsmith.member, detail: `${recap.wordsmith.avgWords} words per message` } : null,
    });
  }

  if (extended && (recap.biggestFan || recap.bestDuo)) {
    slides.push({ id: "fans", kind: "fans", tone: "coral", title: "Biggest fans", biggestFan: recap.biggestFan, bestDuo: recap.bestDuo });
  }

  if (extended && (recap.mostMentioned || recap.mostRepliedTo)) {
    slides.push({
      id: "conversation", kind: "conversation", tone: "violet", title: "The center of attention",
      mostMentioned: recap.mostMentioned ? { member: recap.mostMentioned.member, detail: `@mentioned ${fullNumber(recap.mostMentioned.count)} times` } : null,
      mostRepliedTo: recap.mostRepliedTo ? { member: recap.mostRepliedTo.member, detail: `${fullNumber(recap.mostRepliedTo.count)} replies to their messages` } : null,
    });
  }

  if (recap.eras.length > 0) {
    slides.push({
      id: "eras", kind: "eras", tone: "yellow", title: recap.eras.length === 1 ? "One new name" : `${recap.eras.length} group names`,
      eras: recap.eras.map((era) => ({ name: era.name, date: formatDay(era.date, multiYear), actor: era.actor })),
    });
  }

  if (!extended && canImport) {
    slides.push({ id: "unlock", kind: "unlock", tone: "ink", title: "Unlock more of your Recap" });
  }

  const stats = [
    { label: "Messages", value: compactNumber(totals.messages) },
    { label: "Likes", value: compactNumber(totals.likes) },
    { label: "Active days", value: fullNumber(totals.activeDays) },
  ];
  if (recap.longestStreak && recap.longestStreak.days >= 3) stats.push({ label: "Longest streak", value: `${recap.longestStreak.days} days` });
  if (recap.topReactions[0]) stats.push({ label: "Top reaction", value: recap.topReactions[0].label });
  if (extended && totals.photos > 0) stats.push({ label: "Photos", value: compactNumber(totals.photos) });
  slides.push({
    id: "outro", kind: "outro", tone: "violet", title: recap.periodKind === "year" ? `That was ${periodLabel}` : "That's a wrap",
    groupName, periodLabel, stats: stats.slice(0, 6), topPoster: recap.topPosters[0]?.member ?? null,
  });

  return slides;
}
