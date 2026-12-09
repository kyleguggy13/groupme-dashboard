import { cache } from "react";
import { demoMemberRecap, demoRecap } from "@/lib/demo-recap";
import { demoData } from "@/lib/demo-data";
import { initialsFor, isPlainLike, reactionLabel } from "@/lib/format";
import { getMemberPhotos } from "@/lib/member-photos";
import { parsePeriod, requestWindow, resolvePeriod, yearWindow } from "@/lib/period";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { GroupRecap, MemberRecap, RecapMember, Viewer } from "@/lib/types";

/** Avatar tones, matching the .avatar-* classes in globals.css. */
const TONES = ["violet", "coral", "mint", "blue", "yellow", "pink", "teal"];

/** A tone that stays the same for a member on every slide. */
export function memberTone(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

type MemberRefDto = { member_id: string; display_name: string };
type RecapPayload = {
  metrics_version: number | null;
  year: number | null;
  /** plain_likes arrives with 202612090003; before it, reactions includes plain likes. */
  totals: { messages: number; likes: number; plain_likes?: number; reactions: number; active_days: number; members: number; words: number; photos: number; videos: number } | null;
  previous_totals: { messages: number; likes: number } | null;
  by_month: Array<{ month: string; messages: number }> | null;
  by_weekday: number[] | null;
  by_hour: number[] | null;
  busiest_day: { date: string; messages: number } | null;
  longest_streak: { days: number; start: string; end: string } | null;
  top_messages: Array<MemberRefDto & { date: string; likes: number; words: number; attachment_types: string[] }> | null;
  top_reactions: Array<{ key: string; count: number }> | null;
  top_posters: Array<MemberRefDto & { messages: number; likes: number }> | null;
  most_loved: (MemberRefDto & { messages: number; likes: number; rate: number }) | null;
  night_owl: (MemberRefDto & { messages: number; share: number }) | null;
  early_bird: (MemberRefDto & { messages: number; share: number }) | null;
  biggest_fan: { fan: MemberRefDto; idol: MemberRefDto; likes: number } | null;
  best_duo: { a: MemberRefDto; b: MemberRefDto; likes: number } | null;
  photographer: (MemberRefDto & { count: number }) | null;
  wordsmith: (MemberRefDto & { avg_words: number }) | null;
  most_mentioned: (MemberRefDto & { count: number }) | null;
  most_replied_to: (MemberRefDto & { count: number }) | null;
  eras: Array<{ date: string; name: string; actor: string | null }> | null;
};

/** GroupMe profile photos by member id. */
type Photos = ReadonlyMap<string, string>;
const NO_PHOTOS: Photos = new Map();

function member(ref: MemberRefDto, photos: Photos): RecapMember {
  const id = String(ref.member_id);
  const name = String(ref.display_name ?? "Unknown member");
  return { id, name, initials: initialsFor(name), color: memberTone(id), avatarUrl: photos.get(id) ?? null };
}

function numbers(values: number[] | null, length: number): number[] {
  return Array.from({ length }, (_, index) => Number(values?.[index] ?? 0));
}

/**
 * The RPC keys reactions by code; merge keys that share a display label ("emoji" and "Like").
 * Plain likes are set apart from emoji reactions. Since 202612090003 the RPC does that
 * itself; for an older RPC, take them out of top_reactions and the reaction total here.
 */
function splitReactions(rows: Array<{ key: string; count: number }> | null | undefined, totals: { reactions?: number; plain_likes?: number } | null | undefined) {
  const reactions = new Map<string, number>();
  let likesInReactions = 0;
  for (const row of rows ?? []) {
    const label = reactionLabel(row.key);
    if (isPlainLike(label)) {
      likesInReactions += Number(row.count);
      continue;
    }
    reactions.set(label, (reactions.get(label) ?? 0) + Number(row.count));
  }
  const splitByRpc = totals?.plain_likes !== undefined && totals?.plain_likes !== null;
  return {
    topReactions: Array.from(reactions, ([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    plainLikes: splitByRpc ? Number(totals?.plain_likes) : likesInReactions,
    emojiTotal: Math.max(0, Number(totals?.reactions ?? 0) - (splitByRpc ? 0 : likesInReactions)),
  };
}

/** Maps the get_group_recap JSON to the shape the slides use. Exported for tests. */
export function mapRecapPayload(payload: RecapPayload, period: { label: string; kind: GroupRecap["periodKind"] }, photos: Photos = NO_PHOTOS): GroupRecap {
  const totals = payload.totals;
  const ref = (row: MemberRefDto) => member(row, photos);
  const { topReactions, plainLikes, emojiTotal } = splitReactions(payload.top_reactions, totals);
  return {
    periodLabel: period.label,
    periodKind: period.kind,
    year: payload.year === null || payload.year === undefined ? null : Number(payload.year),
    metricsVersion: Number(payload.metrics_version ?? 1),
    totals: {
      messages: Number(totals?.messages ?? 0),
      likes: Number(totals?.likes ?? 0),
      plainLikes,
      reactions: emojiTotal,
      activeDays: Number(totals?.active_days ?? 0),
      members: Number(totals?.members ?? 0),
      words: Number(totals?.words ?? 0),
      photos: Number(totals?.photos ?? 0),
      videos: Number(totals?.videos ?? 0),
    },
    previousTotals: payload.previous_totals ? { messages: Number(payload.previous_totals.messages), likes: Number(payload.previous_totals.likes) } : null,
    byMonth: (payload.by_month ?? []).map((row) => ({ month: String(row.month), messages: Number(row.messages) })),
    byWeekday: numbers(payload.by_weekday, 7),
    byHour: numbers(payload.by_hour, 24),
    busiestDay: payload.busiest_day ? { date: String(payload.busiest_day.date), messages: Number(payload.busiest_day.messages) } : null,
    longestStreak: payload.longest_streak ? { days: Number(payload.longest_streak.days), start: String(payload.longest_streak.start), end: String(payload.longest_streak.end) } : null,
    topMessages: (payload.top_messages ?? []).map((row) => ({ member: ref(row), date: String(row.date), likes: Number(row.likes), words: Number(row.words), attachmentTypes: (row.attachment_types ?? []).map(String) })),
    topReactions,
    topPosters: (payload.top_posters ?? []).map((row) => ({ member: ref(row), messages: Number(row.messages), likes: Number(row.likes) })),
    mostLoved: payload.most_loved ? { member: ref(payload.most_loved), messages: Number(payload.most_loved.messages), likes: Number(payload.most_loved.likes), rate: Number(payload.most_loved.rate) } : null,
    nightOwl: payload.night_owl ? { member: ref(payload.night_owl), messages: Number(payload.night_owl.messages), share: Number(payload.night_owl.share) } : null,
    earlyBird: payload.early_bird ? { member: ref(payload.early_bird), messages: Number(payload.early_bird.messages), share: Number(payload.early_bird.share) } : null,
    biggestFan: payload.biggest_fan ? { fan: ref(payload.biggest_fan.fan), idol: ref(payload.biggest_fan.idol), likes: Number(payload.biggest_fan.likes) } : null,
    bestDuo: payload.best_duo ? { a: ref(payload.best_duo.a), b: ref(payload.best_duo.b), likes: Number(payload.best_duo.likes) } : null,
    photographer: payload.photographer ? { member: ref(payload.photographer), count: Number(payload.photographer.count) } : null,
    wordsmith: payload.wordsmith ? { member: ref(payload.wordsmith), avgWords: Number(payload.wordsmith.avg_words) } : null,
    mostMentioned: payload.most_mentioned ? { member: ref(payload.most_mentioned), count: Number(payload.most_mentioned.count) } : null,
    mostRepliedTo: payload.most_replied_to ? { member: ref(payload.most_replied_to), count: Number(payload.most_replied_to.count) } : null,
    eras: (payload.eras ?? []).map((row) => ({ date: String(row.date), name: String(row.name), actor: row.actor ? String(row.actor) : null })),
  };
}

export const getGroupRecap = cache(async (viewer: Viewer, period?: string, customFrom?: string, customTo?: string): Promise<GroupRecap> => {
  const request = parsePeriod(period, customFrom, customTo);
  const kind: GroupRecap["periodKind"] = request.kind === "all" ? "all" : request.kind === "custom" ? "custom" : "year";

  if (isDemoMode) {
    const window = resolvePeriod(period, demoData.availableYears, customFrom, customTo);
    return { ...demoRecap, periodLabel: window.shortLabel, periodKind: kind, year: kind === "year" ? Number(window.shortLabel) : null, previousTotals: kind === "year" ? demoRecap.previousTotals : null };
  }

  const window = requestWindow(request);
  const supabase = await createClient();
  const photosRequest = getMemberPhotos(viewer);
  const { data, error } = await supabase.rpc("get_group_recap", {
    p_group_id: viewer.groupId,
    p_from: window?.from ?? null,
    p_to: window?.to ?? null,
    p_latest_year: window === null,
  });
  if (error) {
    console.error("Recap RPC failed", { rpc: "get_group_recap", code: error.code, message: error.message, details: error.details, hint: error.hint });
    throw new Error(`get_group_recap failed: ${error.message}`);
  }
  const payload = (data ?? {}) as RecapPayload;
  const label = window?.shortLabel ?? yearWindow(Number(payload.year ?? new Date().getFullYear())).shortLabel;
  return mapRecapPayload(payload, { label, kind }, await photosRequest);
});

type CountRefDto = MemberRefDto & { count: number };
type MemberRecapPayload = {
  metrics_version: number | null;
  year: number | null;
  member: MemberRefDto | null;
  totals: {
    messages: number; likes: number; plain_likes?: number; reactions: number; active_days: number; words: number;
    photos: number; videos: number; night: number; early: number; likes_given: number; mentions: number; replies: number;
  } | null;
  group_totals: { messages: number; members: number; words: number } | null;
  rank: { messages: number; likes: number; of: number } | null;
  previous_totals: { messages: number; likes: number } | null;
  by_month: Array<{ month: string; messages: number }> | null;
  by_weekday: number[] | null;
  by_hour: number[] | null;
  busiest_day: { date: string; messages: number } | null;
  longest_streak: { days: number; start: string; end: string } | null;
  top_messages: Array<MemberRefDto & { date: string; likes: number; words: number; attachment_types: string[] }> | null;
  top_reactions: Array<{ key: string; count: number }> | null;
  biggest_fan: CountRefDto | null;
  favorite_member: CountRefDto | null;
  reply_partner: CountRefDto | null;
};

function counted(ref: CountRefDto | null | undefined, photos: Photos): { member: RecapMember; count: number } | null {
  return ref ? { member: member(ref, photos), count: Number(ref.count) } : null;
}

/** Maps the get_member_recap JSON to the shape the personal slides use. Exported for tests. */
export function mapMemberRecapPayload(payload: MemberRecapPayload, period: { label: string; kind: GroupRecap["periodKind"] }, fallback: MemberRefDto, photos: Photos = NO_PHOTOS): MemberRecap {
  const totals = payload.totals;
  const ref = (row: MemberRefDto) => member(row, photos);
  const { topReactions, plainLikes, emojiTotal } = splitReactions(payload.top_reactions, totals);
  return {
    periodLabel: period.label,
    periodKind: period.kind,
    year: payload.year === null || payload.year === undefined ? null : Number(payload.year),
    metricsVersion: Number(payload.metrics_version ?? 1),
    member: ref(payload.member ?? fallback),
    totals: {
      messages: Number(totals?.messages ?? 0),
      likes: Number(totals?.likes ?? 0),
      plainLikes,
      reactions: emojiTotal,
      activeDays: Number(totals?.active_days ?? 0),
      words: Number(totals?.words ?? 0),
      photos: Number(totals?.photos ?? 0),
      videos: Number(totals?.videos ?? 0),
      night: Number(totals?.night ?? 0),
      early: Number(totals?.early ?? 0),
      likesGiven: Number(totals?.likes_given ?? 0),
      mentions: Number(totals?.mentions ?? 0),
      replies: Number(totals?.replies ?? 0),
    },
    groupTotals: {
      messages: Number(payload.group_totals?.messages ?? 0),
      members: Number(payload.group_totals?.members ?? 0),
      words: Number(payload.group_totals?.words ?? 0),
    },
    rank: payload.rank ? { messages: Number(payload.rank.messages), likes: Number(payload.rank.likes), of: Number(payload.rank.of) } : null,
    previousTotals: payload.previous_totals ? { messages: Number(payload.previous_totals.messages), likes: Number(payload.previous_totals.likes) } : null,
    byMonth: (payload.by_month ?? []).map((row) => ({ month: String(row.month), messages: Number(row.messages) })),
    byWeekday: numbers(payload.by_weekday, 7),
    byHour: numbers(payload.by_hour, 24),
    busiestDay: payload.busiest_day ? { date: String(payload.busiest_day.date), messages: Number(payload.busiest_day.messages) } : null,
    longestStreak: payload.longest_streak ? { days: Number(payload.longest_streak.days), start: String(payload.longest_streak.start), end: String(payload.longest_streak.end) } : null,
    topMessages: (payload.top_messages ?? []).map((row) => ({ member: ref(row), date: String(row.date), likes: Number(row.likes), words: Number(row.words), attachmentTypes: (row.attachment_types ?? []).map(String) })),
    topReactions,
    biggestFan: counted(payload.biggest_fan, photos),
    favoriteMember: counted(payload.favorite_member, photos),
    replyPartner: counted(payload.reply_partner, photos),
  };
}

/**
 * One member's Recap. memberId is the GroupMe member; the database lets members load only
 * their own, and owners and admins load anyone. Returns null when that member isn't in the group.
 */
export const getMemberRecap = cache(async (viewer: Viewer, memberId: string, period?: string, customFrom?: string, customTo?: string): Promise<MemberRecap | null> => {
  const request = parsePeriod(period, customFrom, customTo);
  const kind: GroupRecap["periodKind"] = request.kind === "all" ? "all" : request.kind === "custom" ? "custom" : "year";

  if (isDemoMode) {
    const window = resolvePeriod(period, demoData.availableYears, customFrom, customTo);
    const recap = demoMemberRecap(memberId);
    return recap && { ...recap, periodLabel: window.shortLabel, periodKind: kind, year: kind === "year" ? Number(window.shortLabel) : null, previousTotals: kind === "year" ? recap.previousTotals : null };
  }

  const window = requestWindow(request);
  const supabase = await createClient();
  const photosRequest = getMemberPhotos(viewer);
  const { data, error } = await supabase.rpc("get_member_recap", {
    p_group_id: viewer.groupId,
    p_member_id: memberId,
    p_from: window?.from ?? null,
    p_to: window?.to ?? null,
    p_latest_year: window === null,
  });
  if (error) {
    // P0002: the member isn't in the group (or was excluded from the snapshot).
    if (error.code === "P0002") return null;
    console.error("Recap RPC failed", { rpc: "get_member_recap", code: error.code, message: error.message, details: error.details, hint: error.hint });
    throw new Error(`get_member_recap failed: ${error.message}`);
  }
  const payload = (data ?? {}) as MemberRecapPayload;
  const label = window?.shortLabel ?? yearWindow(Number(payload.year ?? new Date().getFullYear())).shortLabel;
  return mapMemberRecapPayload(payload, { label, kind }, { member_id: memberId, display_name: "Unknown member" }, await photosRequest);
});
