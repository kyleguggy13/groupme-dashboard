import { cache } from "react";
import { demoRecap } from "@/lib/demo-recap";
import { demoData } from "@/lib/demo-data";
import { initialsFor, isPlainLike, reactionLabel } from "@/lib/format";
import { parsePeriod, requestWindow, resolvePeriod, yearWindow } from "@/lib/period";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { GroupRecap, RecapMember, Viewer } from "@/lib/types";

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

function member(ref: MemberRefDto): RecapMember {
  const name = String(ref.display_name ?? "Unknown member");
  return { id: String(ref.member_id), name, initials: initialsFor(name), color: memberTone(String(ref.member_id)) };
}

function numbers(values: number[] | null, length: number): number[] {
  return Array.from({ length }, (_, index) => Number(values?.[index] ?? 0));
}

/** Maps the get_group_recap JSON to the shape the slides use. Exported for tests. */
export function mapRecapPayload(payload: RecapPayload, period: { label: string; kind: GroupRecap["periodKind"] }): GroupRecap {
  const totals = payload.totals;
  // The RPC keys reactions by code; merge keys that share a display label ("emoji" and "Like").
  // Plain likes are set apart from emoji reactions. Since 202612090003 the RPC does that
  // itself; for an older RPC, take them out of top_reactions and the reaction total here.
  const reactions = new Map<string, number>();
  let likesInReactions = 0;
  for (const row of payload.top_reactions ?? []) {
    const label = reactionLabel(row.key);
    if (isPlainLike(label)) {
      likesInReactions += Number(row.count);
      continue;
    }
    reactions.set(label, (reactions.get(label) ?? 0) + Number(row.count));
  }
  const splitByRpc = totals?.plain_likes !== undefined && totals?.plain_likes !== null;
  const plainLikes = splitByRpc ? Number(totals?.plain_likes) : likesInReactions;
  const emojiTotal = Math.max(0, Number(totals?.reactions ?? 0) - (splitByRpc ? 0 : likesInReactions));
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
    topMessages: (payload.top_messages ?? []).map((row) => ({ member: member(row), date: String(row.date), likes: Number(row.likes), words: Number(row.words), attachmentTypes: (row.attachment_types ?? []).map(String) })),
    topReactions: Array.from(reactions, ([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    topPosters: (payload.top_posters ?? []).map((row) => ({ member: member(row), messages: Number(row.messages), likes: Number(row.likes) })),
    mostLoved: payload.most_loved ? { member: member(payload.most_loved), messages: Number(payload.most_loved.messages), likes: Number(payload.most_loved.likes), rate: Number(payload.most_loved.rate) } : null,
    nightOwl: payload.night_owl ? { member: member(payload.night_owl), messages: Number(payload.night_owl.messages), share: Number(payload.night_owl.share) } : null,
    earlyBird: payload.early_bird ? { member: member(payload.early_bird), messages: Number(payload.early_bird.messages), share: Number(payload.early_bird.share) } : null,
    biggestFan: payload.biggest_fan ? { fan: member(payload.biggest_fan.fan), idol: member(payload.biggest_fan.idol), likes: Number(payload.biggest_fan.likes) } : null,
    bestDuo: payload.best_duo ? { a: member(payload.best_duo.a), b: member(payload.best_duo.b), likes: Number(payload.best_duo.likes) } : null,
    photographer: payload.photographer ? { member: member(payload.photographer), count: Number(payload.photographer.count) } : null,
    wordsmith: payload.wordsmith ? { member: member(payload.wordsmith), avgWords: Number(payload.wordsmith.avg_words) } : null,
    mostMentioned: payload.most_mentioned ? { member: member(payload.most_mentioned), count: Number(payload.most_mentioned.count) } : null,
    mostRepliedTo: payload.most_replied_to ? { member: member(payload.most_replied_to), count: Number(payload.most_replied_to.count) } : null,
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
  return mapRecapPayload(payload, { label, kind });
});
