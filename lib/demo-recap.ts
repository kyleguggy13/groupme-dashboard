import { demoData } from "@/lib/demo-data";
import type { GroupRecap, RecapMember } from "@/lib/types";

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
