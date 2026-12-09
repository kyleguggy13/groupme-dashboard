import { cache } from "react";
import { demoData } from "@/lib/demo-data";
import { emojiReactions, initialsFor, topEmojiReaction } from "@/lib/format";
import { parsePeriod, requestWindow, resolvePeriod, yearWindow } from "@/lib/period";
import { buildActivityGrid, type ActivityGrid, type DailyCount } from "@/lib/activity-grid";
import { getMemberPhotos } from "@/lib/member-photos";
import { localDate, rankGroupNames, type NameRankingItem } from "@/lib/name-ranking";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { DashboardData, GroupHistoryEvent, MemberStat, RankingDto, RecapSummaryDto, Viewer } from "@/lib/types";

export type DashboardDataScope = "full" | "rankings" | "timeline" | "member";

/** Avatar tone names, matching the .avatar-* classes in globals.css. */
const MEMBER_TONES = ["violet", "coral", "mint", "blue", "yellow", "pink", "teal"];
/** Reaction bar colors, using the CSS color tokens. */
export const REACTION_COLORS = ["var(--coral)", "var(--violet)", "var(--yellow)", "var(--mint)", "var(--blue)"];

type DashboardPayload = {
  years: number[] | null;
  resolved_year: number | null;
  summary: RecapSummaryDto | null;
  rankings: RankingDto[] | null;
  trend: Array<{ label: string; message_count: number; favorite_count: number }> | null;
  history: Array<{ event_id: number | string; occurred_at: string; event_type: string; display_value: string | null; actor_name: string | null }> | null;
};

function demoDashboard(period?: string, customFrom?: string, customTo?: string, timelineMemberId?: string): DashboardData {
  const window = resolvePeriod(period, demoData.availableYears, customFrom, customTo);
  const base = { ...demoData, activePeriodLabel: window.label, activePeriodShortLabel: window.shortLabel };
  if (!timelineMemberId) return base;
  const member = demoData.members.find((item) => item.id === timelineMemberId);
  const ratio = (member?.messages ?? 0) / Math.max(demoData.summary.messages, 1);
  return { ...base, trend: demoData.trend.map((point) => ({ ...point, messages: Math.round(point.messages * ratio), favorites: Math.round(point.favorites * ratio) })) };
}

/** Years that have data for the viewer's group, newest first. Used by the period chip in the shell. */
export const getAvailableYears = cache(async (viewer: Viewer): Promise<number[]> => {
  if (isDemoMode) return demoData.availableYears;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_years", { p_group_id: viewer.groupId });
  if (error) throw new Error(`get_available_years failed: ${error.message}`);
  return ((data ?? []) as Array<{ year: number }>).map((row) => Number(row.year)).sort((a, b) => b - a);
});

export const getDashboardData = cache(async (
  viewer: Viewer,
  period?: string,
  customFrom?: string,
  customTo?: string,
  timelineMemberId?: string,
  scope: DashboardDataScope = "full",
): Promise<DashboardData> => {
  if (isDemoMode) return demoDashboard(period, customFrom, customTo, timelineMemberId);

  const request = parsePeriod(period, customFrom, customTo);
  const window = requestWindow(request);
  const supabase = await createClient();
  const photosRequest = getMemberPhotos(viewer);
  const { data, error } = await supabase.rpc("get_dashboard", {
    p_group_id: viewer.groupId,
    p_from: window?.from ?? null,
    p_to: window?.to ?? null,
    p_latest_year: window === null,
    p_include_summary: scope === "full",
    p_include_trend: scope === "full" || scope === "timeline" || scope === "member",
    p_include_history: scope === "full" || scope === "timeline",
    p_member_ids: timelineMemberId ? [timelineMemberId] : null,
  });
  if (error) {
    console.error("Dashboard RPC failed", { rpc: "get_dashboard", code: error.code, message: error.message, details: error.details, hint: error.hint });
    throw new Error(`get_dashboard failed: ${error.message}`);
  }

  const payload = (data ?? {}) as DashboardPayload;
  const photos = await photosRequest;
  const years = (payload.years ?? []).map(Number);
  const resolved = window ?? yearWindow(payload.resolved_year ?? years[0] ?? new Date().getFullYear());
  const summary = payload.summary;
  const rankings = payload.rankings ?? [];

  // Emoji reactions only: plain likes have their own counts (favorites), so they stay
  // out of the reaction mix, the top reaction and each member's reactions.
  const reactionTotals = rankings.reduce<Record<string, number>>((totals, row) => {
    Object.entries(emojiReactions(row.reaction_counts ?? {})).forEach(([key, count]) => { totals[key] = (totals[key] ?? 0) + count; });
    return totals;
  }, {});

  const members: MemberStat[] = rankings.map((row, index) => ({
    id: row.member_id,
    name: row.display_name,
    initials: initialsFor(row.display_name),
    color: MEMBER_TONES[index % MEMBER_TONES.length],
    avatarUrl: photos.get(row.member_id) ?? null,
    messages: Number(row.message_count),
    favorites: Number(row.favorite_count),
    favoriteRate: row.favorite_rate === null ? null : Number(row.favorite_rate),
    rank: index + 1,
    reactions: emojiReactions(row.reaction_counts ?? {}),
  }));

  return {
    availableYears: years,
    activePeriodLabel: resolved.label,
    activePeriodShortLabel: resolved.shortLabel,
    summary: {
      messages: Number(summary?.message_count ?? 0),
      favorites: Number(summary?.favorite_count ?? 0),
      members: Number(summary?.member_count ?? 0),
      activeDays: Number(summary?.active_days ?? 0),
      // Taken from the rankings rather than summary.top_reaction, which counts plain likes.
      topReaction: topEmojiReaction(reactionTotals) ?? "—",
    },
    members,
    trend: (payload.trend ?? []).map((row) => ({ label: String(row.label), messages: Number(row.message_count), favorites: Number(row.favorite_count) })),
    history: (payload.history ?? []).map((row): GroupHistoryEvent => ({
      id: String(row.event_id),
      date: String(row.occurred_at),
      type: String(row.event_type),
      title: String(row.display_value ?? ""),
      actor: row.actor_name ? String(row.actor_name) : undefined,
    })),
    reactions: Object.entries(reactionTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, value], index) => ({ name, value, color: REACTION_COLORS[index] })),
    lastImportedAt: summary?.last_imported_at ? String(summary.last_imported_at) : null,
  };
});

/**
 * Group names ranked by how many days each one stood, inside the selected period.
 * Reads the whole rename history (not just the period), so a name set before the
 * period starts still gets its days inside it.
 */
export const getNameRanking = cache(async (
  viewer: Viewer,
  availableYears: number[],
  period?: string,
  customFrom?: string,
  customTo?: string,
): Promise<NameRankingItem[]> => {
  const window = resolvePeriod(period, availableYears, customFrom, customTo);
  const timeZone = viewer.groupTimezone || "UTC";
  const options = { timeZone, today: localDate(new Date(), timeZone), from: window.from?.slice(0, 10) ?? null, to: window.to?.slice(0, 10) ?? null };
  if (isDemoMode) return rankGroupNames(demoData.history, options);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_group_history", { p_group_id: viewer.groupId, p_from: null, p_to: null });
  if (error) {
    console.error("Dashboard RPC failed", { rpc: "get_group_history", code: error.code, message: error.message, details: error.details, hint: error.hint });
    throw new Error(`get_group_history failed: ${error.message}`);
  }
  const events = ((data ?? []) as NonNullable<DashboardPayload["history"]>).map((row): GroupHistoryEvent => ({
    id: String(row.event_id),
    date: String(row.occurred_at),
    type: String(row.event_type),
    title: String(row.display_value ?? ""),
  }));
  return rankGroupNames(events, options);
});

/** A deterministic 0–1 number per date and member, so demo grids look the same on every load. */
function demoNoise(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  return ((hash >>> 0) % 1000) / 1000;
}

/** Fictional daily counts built from the demo monthly trend. */
function demoDailyActivity(years: number[], memberId?: string): DailyCount[] {
  const member = memberId ? demoData.members.find((item) => item.id === memberId) : undefined;
  const ratio = memberId ? (member?.messages ?? 0) / Math.max(demoData.summary.messages, 1) : 1;
  const days: DailyCount[] = [];
  years.forEach((year) => {
    for (let day = Date.UTC(year, 0, 1); day <= Date.UTC(year, 11, 31); day += 86_400_000) {
      const date = new Date(day).toISOString().slice(0, 10);
      const noise = demoNoise(`${date}:${memberId ?? "group"}`);
      if (noise < (memberId ? 0.45 : 0.15)) continue;
      const monthly = demoData.trend[Number(date.slice(5, 7)) - 1]?.messages ?? 0;
      const messages = Math.round((monthly / 30) * ratio * noise * noise * 2.2);
      if (messages > 0) days.push({ date, messages });
    }
  });
  return days;
}

/**
 * Messages per local day for the activity grid, for the whole group or one member,
 * laid out for the selected period.
 */
export const getActivityGrid = cache(async (
  viewer: Viewer,
  availableYears: number[],
  period?: string,
  customFrom?: string,
  customTo?: string,
  memberId?: string,
): Promise<ActivityGrid> => {
  const window = resolvePeriod(period, availableYears, customFrom, customTo);
  const today = localDate(new Date(), viewer.groupTimezone || "UTC");
  const options = { from: window.from?.slice(0, 10) ?? null, to: window.to?.slice(0, 10) ?? null, today };
  if (isDemoMode) return buildActivityGrid(demoDailyActivity(availableYears, memberId), options);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_daily_activity", {
    p_group_id: viewer.groupId,
    p_from: window.from,
    p_to: window.to,
    p_member_ids: memberId ? [memberId] : null,
  });
  if (error) {
    console.error("Dashboard RPC failed", { rpc: "get_daily_activity", code: error.code, message: error.message, details: error.details, hint: error.hint });
    throw new Error(`get_daily_activity failed: ${error.message}`);
  }
  const days = ((data ?? []) as Array<[string, number | string]>).map(([date, messages]): DailyCount => ({ date: String(date), messages: Number(messages) }));
  return buildActivityGrid(days, options);
});
