import { demoData } from "@/lib/demo-data";
import type { GroupRecap, MemberRecap, RecapMember } from "@/lib/types";

const byId = new Map<string, RecapMember>(demoData.members.map((member) => [member.id, { id: member.id, name: member.name, initials: member.initials, color: member.color }]));
const m = (id: string): RecapMember => byId.get(id)!;

/** A believable group recap for demo mode, consistent with demoData. */
export const demoRecap: GroupRecap = {
  periodLabel: "2026",
  periodKind: "year",
  year: 2026,
  metricsVersion: 2,
  totals: { messages: 48659, likes: 22940, plainLikes: 15820, reactions: 7120, activeDays: 312, members: 8, words: 412870, photos: 2318, videos: 402 },
  previousTotals: { messages: 41230, likes: 19012 },
  byMonth: demoData.trend.map((point, index) => ({ month: `2026-${String(index + 1).padStart(2, "0")}-01`, messages: point.messages })),
  byWeekday: [6420, 6810, 7015, 7290, 8120, 6904, 6100],
  byHour: [1420, 880, 410, 160, 60, 40, 120, 380, 920, 1410, 1880, 2310, 2870, 2650, 2480, 2590, 2860, 3120, 3410, 3720, 4010, 4380, 3640, 2550],
  busiestDay: { date: "2026-07-04", messages: 1184 },
  longestStreak: { days: 97, start: "2026-05-12", end: "2026-08-16" },
  topMessages: [
    { member: m("maya"), date: "2026-03-14", likes: 7, words: 4, attachmentTypes: ["image"] },
    { member: m("jordan"), date: "2026-12-31", likes: 7, words: 23, attachmentTypes: [] },
    { member: m("devon"), date: "2026-07-04", likes: 6, words: 2, attachmentTypes: ["video"] },
  ],
  topReactions: [
    { label: "❤️", count: 3410 },
    { label: "😂", count: 2490 },
    { label: "🔥", count: 1220 },
  ],
  topPosters: demoData.members.slice(0, 3).map((member) => ({ member: m(member.id), messages: member.messages, likes: member.favorites })),
  mostLoved: { member: m("maya"), messages: 7958, likes: 4102, rate: 0.52 },
  nightOwl: { member: m("sam"), messages: 1290, share: 0.201 },
  earlyBird: { member: m("riley"), messages: 612, share: 0.125 },
  biggestFan: { fan: m("alex"), idol: m("maya"), likes: 1204 },
  bestDuo: { a: m("jordan"), b: m("devon"), likes: 1876 },
  photographer: { member: m("devon"), count: 742 },
  wordsmith: { member: m("taylor"), avgWords: 14.6 },
  mostMentioned: { member: m("jordan"), count: 388 },
  mostRepliedTo: { member: m("maya"), count: 1021 },
  eras: [
    { date: "2026-01-01", name: "New Year, Same Problems", actor: "Jordan" },
    { date: "2026-03-14", name: "Spring Break Survivors", actor: "Maya" },
    { date: "2026-06-21", name: "Hot Chat Summer", actor: "Devon" },
    { date: "2026-10-31", name: "The Day Ones", actor: "Alex" },
  ],
};

/** A believable personal Recap for one demo member, scaled from their share of the group. */
export function demoMemberRecap(memberId: string): MemberRecap | null {
  const index = demoData.members.findIndex((row) => row.id === memberId);
  if (index < 0) return null;
  const stats = demoData.members[index];
  const self = m(memberId);
  const others = demoData.members.filter((row) => row.id !== memberId).map((row) => m(row.id));
  const share = stats.messages / demoRecap.totals.messages;
  const scale = (value: number) => Math.round(value * share);
  const plainLikes = Math.round(stats.favorites * 0.69);
  // Scale the demo emoji counts so they add up to the emoji share of their likes.
  const emojiShare = (stats.favorites - plainLikes) / Math.max(1, Object.values(stats.reactions).reduce((sum, count) => sum + count, 0));
  const reactions = Object.entries(stats.reactions).sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count: Math.round(count * emojiShare) }));
  return {
    periodLabel: "2026",
    periodKind: "year",
    year: 2026,
    metricsVersion: 2,
    member: self,
    totals: {
      messages: stats.messages, likes: stats.favorites, plainLikes, reactions: reactions.reduce((sum, row) => sum + row.count, 0),
      activeDays: Math.min(312, 140 + scale(1200)), words: scale(demoRecap.totals.words), photos: scale(demoRecap.totals.photos),
      videos: scale(demoRecap.totals.videos), night: Math.round(stats.messages * (memberId === "sam" ? 0.201 : 0.06)),
      early: Math.round(stats.messages * (memberId === "riley" ? 0.125 : 0.03)), likesGiven: Math.round(stats.favorites * 0.94),
      mentions: scale(1700), replies: scale(4300),
    },
    groupTotals: { messages: demoRecap.totals.messages, members: demoRecap.totals.members, words: demoRecap.totals.words },
    rank: { messages: stats.rank, likes: [...demoData.members].sort((a, b) => b.favorites - a.favorites).findIndex((row) => row.id === memberId) + 1, of: demoData.members.length },
    previousTotals: { messages: Math.round(stats.messages * 0.86), likes: Math.round(stats.favorites * 0.83) },
    byMonth: demoRecap.byMonth.map((row) => ({ month: row.month, messages: scale(row.messages) })),
    byWeekday: demoRecap.byWeekday.map(scale),
    byHour: demoRecap.byHour.map((value, hour) => scale(hour >= 22 || hour < 2 ? value * 1.4 : value)),
    busiestDay: { date: "2026-07-04", messages: scale(1184) },
    longestStreak: { days: 20 + index, start: "2026-06-02", end: `2026-06-${String(21 + index).padStart(2, "0")}` },
    topMessages: [
      { member: self, date: "2026-03-14", likes: 7, words: 4, attachmentTypes: ["image"] },
      { member: self, date: "2026-08-02", likes: 6, words: 12, attachmentTypes: [] },
      { member: self, date: "2026-11-20", likes: 5, words: 2, attachmentTypes: [] },
    ],
    topReactions: reactions,
    biggestFan: { member: others[0], count: Math.round(stats.favorites * 0.21) },
    favoriteMember: { member: others[1] ?? others[0], count: Math.round(stats.favorites * 0.19) },
    replyPartner: { member: others[0], count: scale(900) },
  };
}
