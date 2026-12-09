import { compactNumber, fullNumber } from "@/lib/format";
import type { GroupRecap, MemberRecap, RecapMember } from "@/lib/types";

export type RecapTone = "violet" | "coral" | "mint" | "yellow" | "blue" | "ink";

type SlideBase = {
  id: string; tone: RecapTone; /** Announced to screen readers and shown in the grid. */ title: string;
  /** Set on a member's own Recap: the slide speaks to "you" instead of the group. */
  personal?: boolean;
};
type Award = { member: RecapMember; detail: string };

export type RecapSlide = SlideBase & (
  | { kind: "intro"; groupName: string; periodLabel: string }
  | { kind: "messages"; messages: number; activeDays: number; members: number; growth: number | null; previousLabel: string | null }
  | { kind: "months"; months: Array<{ label: string; messages: number }>; peak: { label: string; messages: number } }
  | { kind: "busiest-day"; label: string; messages: number; timesAverage: number | null }
  | { kind: "rhythm"; hours: number[]; peakHour: string; weekdays: Array<{ label: string; messages: number }>; topWeekday: string; chip?: string | null }
  | { kind: "streak"; days: number; range: string }
  | { kind: "owls"; nightOwl: Award | null; earlyBird: Award | null }
  | { kind: "mvps"; podium: Array<{ member: RecapMember; messages: number }>; mostLoved: Award | null }
  | { kind: "top-message"; member: RecapMember; date: string; likes: number; hint: string; runnersUp: Array<{ member: RecapMember; likes: number }> }
  /** likes is plain likes; total and reactions are emoji reactions only. */
  | { kind: "reactions"; likes: number; total: number; reactions: Array<{ label: string; count: number; share: number }> }
  | { kind: "media"; photos: number; videos: number; photographer: Award | null }
  | { kind: "words"; words: number; comparison: string; wordsmith: Award | null; perMessage?: string | null }
  | { kind: "fans"; biggestFan: { fan: RecapMember; idol: RecapMember; likes: number } | null; bestDuo: { a: RecapMember; b: RecapMember; likes: number } | null }
  | { kind: "conversation"; mostMentioned: Award | null; mostRepliedTo: Award | null }
  | { kind: "eras"; eras: Array<{ name: string; date: string; actor: string | null }> }
  | { kind: "unlock" }
  | { kind: "outro"; groupName: string; periodLabel: string; stats: Array<{ label: string; value: string }>; featured: { label: string; member: RecapMember } | null }
  // A member's own Recap.
  | { kind: "you-messages"; messages: number; activeDays: number; share: number; rank: { position: number; of: number } | null; growth: number | null; previousLabel: string | null }
  | { kind: "you-fans"; biggestFan: { member: RecapMember; count: number } | null; favorite: { member: RecapMember; count: number } | null; given: number; received: number }
  | { kind: "you-conversation"; mentions: number; replies: number; replyPartner: Award | null }
  | { kind: "you-awards"; member: RecapMember; awards: Array<{ icon: string; label: string; detail: string }> }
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
    groupName, periodLabel, stats: stats.slice(0, 6), featured: recap.topPosters[0] ? { label: "MVP", member: recap.topPosters[0].member } : null,
  });

  return slides;
}

const PLACES = ["", "1st", "2nd", "3rd"];

/** "1st", "2nd", "11th", "23rd". */
export function ordinal(value: number): string {
  if (value < PLACES.length) return PLACES[value];
  const tens = value % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th";
  return `${value}${suffix}`;
}

/** The group Recap's awards that went to this member, in the order the group story shows them. */
export function memberAwards(memberId: string, group: GroupRecap | null): Array<{ icon: string; label: string; detail: string }> {
  if (!group) return [];
  const awards: Array<{ icon: string; label: string; detail: string }> = [];
  const podium = group.topPosters.findIndex((row) => row.member.id === memberId);
  if (podium >= 0) {
    awards.push({ icon: ["🏆", "🥈", "🥉"][podium], label: podium === 0 ? "MVP" : `${ordinal(podium + 1)} most messages`, detail: `${fullNumber(group.topPosters[podium].messages)} messages` });
  }
  if (group.mostLoved?.member.id === memberId) awards.push({ icon: "💘", label: "Most loved", detail: `${group.mostLoved.rate.toFixed(2)} likes per message` });
  if (group.nightOwl?.member.id === memberId) awards.push({ icon: "🦉", label: "Night owl", detail: `${percent(group.nightOwl.share)} of your messages after midnight` });
  if (group.earlyBird?.member.id === memberId) awards.push({ icon: "🌅", label: "Early bird", detail: `${percent(group.earlyBird.share)} of your messages before 8 AM` });
  if (group.topMessages[0]?.member.id === memberId) awards.push({ icon: "🔝", label: "Most-liked message", detail: `${fullNumber(group.topMessages[0].likes)} likes on one message` });
  if (group.photographer?.member.id === memberId) awards.push({ icon: "📸", label: "Chief photographer", detail: `${fullNumber(group.photographer.count)} photos and videos` });
  if (group.wordsmith?.member.id === memberId) awards.push({ icon: "✍️", label: "Wordsmith", detail: `${group.wordsmith.avgWords} words per message` });
  if (group.biggestFan?.fan.id === memberId) awards.push({ icon: "🙌", label: "Biggest fan", detail: `You liked ${fullNumber(group.biggestFan.likes)} of ${group.biggestFan.idol.name}'s messages` });
  if (group.bestDuo && (group.bestDuo.a.id === memberId || group.bestDuo.b.id === memberId)) {
    const partner = group.bestDuo.a.id === memberId ? group.bestDuo.b : group.bestDuo.a;
    awards.push({ icon: "👯", label: "Best duo", detail: `With ${partner.name}, ${fullNumber(group.bestDuo.likes)} likes traded` });
  }
  if (group.mostMentioned?.member.id === memberId) awards.push({ icon: "📣", label: "Most mentioned", detail: `@mentioned ${fullNumber(group.mostMentioned.count)} times` });
  if (group.mostRepliedTo?.member.id === memberId) awards.push({ icon: "💬", label: "Most replied to", detail: `${fullNumber(group.mostRepliedTo.count)} replies to your messages` });
  return awards;
}

export interface MemberRecapSlideOptions extends RecapSlideOptions {
  /** The group Recap for the same period, to find the awards this member won. */
  group: GroupRecap | null;
}

/**
 * A member's own story: the same look as the group Recap, told to "you".
 * Slides without enough data are left out, as in the group story.
 */
export function buildMemberRecapSlides(recap: MemberRecap, { groupName, canImport, group }: MemberRecapSlideOptions): RecapSlide[] {
  const slides: RecapSlide[] = [];
  const { totals, member } = recap;
  const periodLabel = recap.periodLabel;
  const extended = recap.metricsVersion >= 2;
  const multiYear = recap.periodKind !== "year";
  const personal = true;

  slides.push({ id: "intro", kind: "intro", tone: "violet", personal, title: `${member.name}'s ${periodLabel} Recap`, groupName, periodLabel });

  const growth = recap.previousTotals && recap.previousTotals.messages > 0 ? (totals.messages - recap.previousTotals.messages) / recap.previousTotals.messages : null;
  const share = recap.groupTotals.messages > 0 ? totals.messages / recap.groupTotals.messages : 0;
  slides.push({
    id: "you-messages", kind: "you-messages", tone: "coral", personal,
    title: `You sent ${fullNumber(totals.messages)} messages`,
    messages: totals.messages, activeDays: totals.activeDays, share,
    rank: recap.rank && recap.rank.of > 1 ? { position: recap.rank.messages, of: recap.rank.of } : null,
    growth, previousLabel: growth !== null && recap.year ? String(recap.year - 1) : null,
  });

  if (recap.byMonth.filter((row) => row.messages > 0).length >= 2) {
    const months = recap.byMonth.map((row) => ({ label: formatMonth(row.month, multiYear), messages: row.messages }));
    const peak = months[argmax(months.map((row) => row.messages))];
    slides.push({ id: "months", kind: "months", tone: "yellow", personal, title: `Your busiest month: ${peak.label}`, months, peak });
  }

  if (recap.busiestDay && recap.busiestDay.messages > 1) {
    const average = totals.activeDays > 0 ? totals.messages / totals.activeDays : 0;
    const timesAverage = average > 0 ? Math.round((recap.busiestDay.messages / average) * 10) / 10 : null;
    slides.push({ id: "busiest-day", kind: "busiest-day", tone: "blue", personal, title: `Your biggest day: ${formatDay(recap.busiestDay.date, true)}`, label: formatDay(recap.busiestDay.date, true), messages: recap.busiestDay.messages, timesAverage: timesAverage && timesAverage >= 1.5 ? timesAverage : null });
  }

  if (totals.messages > 0) {
    const peakHour = formatHour(argmax(recap.byHour));
    const topWeekday = WEEKDAYS[argmax(recap.byWeekday)];
    const nightShare = totals.night / totals.messages;
    const earlyShare = totals.early / totals.messages;
    const chip = nightShare >= 0.1 && nightShare >= earlyShare ? `🦉 ${percent(nightShare)} of your messages after midnight`
      : earlyShare >= 0.1 ? `🌅 ${percent(earlyShare)} of your messages before 8 AM` : null;
    slides.push({
      id: "rhythm", kind: "rhythm", tone: "ink", personal, title: `Your peak hour: ${peakHour}`,
      hours: recap.byHour, peakHour,
      weekdays: recap.byWeekday.map((messages, index) => ({ label: WEEKDAYS[index].slice(0, 3), messages })),
      topWeekday, chip,
    });
  }

  if (recap.longestStreak && recap.longestStreak.days >= 3) {
    const { start, end, days } = recap.longestStreak;
    slides.push({ id: "streak", kind: "streak", tone: "mint", personal, title: `You posted ${days} days in a row`, days, range: `${formatDay(start, multiYear)} – ${formatDay(end, multiYear)}` });
  }

  const top = recap.topMessages[0];
  if (top) {
    slides.push({
      id: "top-message", kind: "top-message", tone: "coral", personal, title: `Your most-liked message: ${fullNumber(top.likes)} likes`,
      member: top.member, date: formatDay(top.date, multiYear), likes: top.likes,
      hint: extended ? lengthHint(top.words, top.attachmentTypes) : "What did it say? You had to be there.",
      runnersUp: [],
    });
  }

  const hasEmoji = recap.topReactions.length > 0 && totals.reactions > 0;
  if (hasEmoji || totals.plainLikes > 0) {
    slides.push({
      id: "reactions", kind: "reactions", tone: "yellow", personal,
      title: [totals.plainLikes > 0 ? `${fullNumber(totals.plainLikes)} likes on your messages` : null, hasEmoji ? `People react to you with ${recap.topReactions[0].label}` : null].filter(Boolean).join(". "),
      likes: totals.plainLikes,
      total: hasEmoji ? totals.reactions : 0,
      reactions: hasEmoji ? recap.topReactions.slice(0, 5).map((row) => ({ ...row, share: row.count / totals.reactions })) : [],
    });
  }

  if (extended && (recap.biggestFan || recap.favoriteMember)) {
    slides.push({
      id: "you-fans", kind: "you-fans", tone: "coral", personal,
      title: recap.biggestFan ? `Your biggest fan: ${recap.biggestFan.member.name}` : `You liked ${recap.favoriteMember!.member.name} most`,
      biggestFan: recap.biggestFan, favorite: recap.favoriteMember, given: totals.likesGiven, received: totals.likes,
    });
  }

  if (extended && (totals.mentions > 0 || totals.replies > 0 || recap.replyPartner)) {
    slides.push({
      id: "you-conversation", kind: "you-conversation", tone: "violet", personal, title: "You in the conversation",
      mentions: totals.mentions, replies: totals.replies,
      replyPartner: recap.replyPartner ? { member: recap.replyPartner.member, detail: `You replied to them ${fullNumber(recap.replyPartner.count)} ${recap.replyPartner.count === 1 ? "time" : "times"}` } : null,
    });
  }

  if (extended && totals.photos + totals.videos > 0) {
    slides.push({
      id: "media", kind: "media", tone: "blue", personal, title: `You shared ${fullNumber(totals.photos)} photos and ${fullNumber(totals.videos)} videos`,
      photos: totals.photos, videos: totals.videos, photographer: null,
    });
  }

  if (extended && totals.words > 0) {
    const mine = totals.words / totals.messages;
    const theirs = recap.groupTotals.messages > 0 ? recap.groupTotals.words / recap.groupTotals.messages : 0;
    slides.push({
      id: "words", kind: "words", tone: "mint", personal, title: `You typed ${compactNumber(totals.words)} words`,
      words: totals.words, comparison: wordComparison(totals.words), wordsmith: null,
      perMessage: theirs > 0 ? `${mine.toFixed(1)} words per message. The chat averages ${theirs.toFixed(1)}.` : null,
    });
  }

  const awards = memberAwards(member.id, group);
  if (awards.length > 0) {
    slides.push({ id: "you-awards", kind: "you-awards", tone: "yellow", personal, title: awards.length === 1 ? `Your award: ${awards[0].label}` : `${awards.length} awards`, member, awards });
  }

  if (!extended && canImport) {
    slides.push({ id: "unlock", kind: "unlock", tone: "ink", personal, title: "Unlock more of your Recap" });
  }

  const stats = [
    { label: "Messages", value: compactNumber(totals.messages) },
    { label: "Likes", value: compactNumber(totals.likes) },
    { label: "Active days", value: fullNumber(totals.activeDays) },
  ];
  if (recap.rank && recap.rank.of > 1) stats.push({ label: "Chat rank", value: `#${recap.rank.messages} of ${recap.rank.of}` });
  if (recap.longestStreak && recap.longestStreak.days >= 3) stats.push({ label: "Longest streak", value: `${recap.longestStreak.days} days` });
  if (recap.topReactions[0]) stats.push({ label: "Top reaction", value: recap.topReactions[0].label });
  slides.push({
    id: "outro", kind: "outro", tone: "violet", personal, title: recap.periodKind === "year" ? `That was your ${periodLabel}` : "That's a wrap",
    groupName, periodLabel, stats: stats.slice(0, 6), featured: { label: "Starring", member },
  });

  return slides;
}
