import { fullNumber } from "@/lib/format";
import type { GroupRecap, RecapMember } from "@/lib/types";

export type AwardId =
  | "mvp" | "second" | "third" | "most-loved" | "night-owl" | "early-bird" | "most-liked-message"
  | "photographer" | "wordsmith" | "biggest-fan" | "best-duo" | "most-mentioned" | "most-replied-to";

export interface AwardDefinition {
  id: AwardId;
  icon: string;
  label: string;
  /** What earns it, in a short plain sentence. */
  description: string;
}

/** Members need this many messages in the period for the per-message awards, as in get_group_recap. */
export const AWARD_MIN_MESSAGES = 25;

/** Every award Recap can hand out, in the order the stories show them. */
export const AWARDS: AwardDefinition[] = [
  { id: "mvp", icon: "🏆", label: "MVP", description: "Sent the most messages." },
  { id: "second", icon: "🥈", label: "2nd most messages", description: "Sent the second most messages." },
  { id: "third", icon: "🥉", label: "3rd most messages", description: "Sent the third most messages." },
  { id: "most-loved", icon: "💘", label: "Most loved", description: `Got the most likes per message, with at least ${AWARD_MIN_MESSAGES} messages.` },
  { id: "night-owl", icon: "🦉", label: "Night owl", description: `Sent the biggest share of their messages between midnight and 5 AM, with at least ${AWARD_MIN_MESSAGES} messages.` },
  { id: "early-bird", icon: "🌅", label: "Early bird", description: `Sent the biggest share of their messages between 5 and 8 AM, with at least ${AWARD_MIN_MESSAGES} messages.` },
  { id: "most-liked-message", icon: "🔝", label: "Most-liked message", description: "Wrote the single message with the most likes." },
  { id: "photographer", icon: "📸", label: "Chief photographer", description: "Shared the most photos and videos." },
  { id: "wordsmith", icon: "✍️", label: "Wordsmith", description: `Wrote the most words per message, with at least ${AWARD_MIN_MESSAGES} messages.` },
  { id: "biggest-fan", icon: "🙌", label: "Biggest fan", description: "Liked one person's messages more than anyone liked anyone else's." },
  { id: "best-duo", icon: "👯", label: "Best duo", description: "The two people who traded the most likes with each other." },
  { id: "most-mentioned", icon: "📣", label: "Most mentioned", description: "Got @mentioned the most." },
  { id: "most-replied-to", icon: "💬", label: "Most replied to", description: "Got the most replies to their messages." },
];

export const AWARD_BY_ID = Object.fromEntries(AWARDS.map((award) => [award.id, award])) as Record<AwardId, AwardDefinition>;

export interface AwardHolders {
  award: AwardDefinition;
  /** Empty when nobody earned it in the period. */
  members: RecapMember[];
  /** The winning number, such as "412 messages"; null when nobody earned it. */
  detail: string | null;
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** Who holds each award in this group Recap, in the same order as AWARDS. */
export function awardHolders(group: GroupRecap): AwardHolders[] {
  const won = new Map<AwardId, { members: RecapMember[]; detail: string }>();
  const podium: AwardId[] = ["mvp", "second", "third"];
  group.topPosters.slice(0, 3).forEach((row, index) => won.set(podium[index], { members: [row.member], detail: `${fullNumber(row.messages)} messages` }));
  if (group.mostLoved) won.set("most-loved", { members: [group.mostLoved.member], detail: `${group.mostLoved.rate.toFixed(2)} likes per message` });
  if (group.nightOwl) won.set("night-owl", { members: [group.nightOwl.member], detail: `${percent(group.nightOwl.share)} of their messages after midnight` });
  if (group.earlyBird) won.set("early-bird", { members: [group.earlyBird.member], detail: `${percent(group.earlyBird.share)} of their messages before 8 AM` });
  const top = group.topMessages[0];
  if (top) won.set("most-liked-message", { members: [top.member], detail: `${fullNumber(top.likes)} likes on one message` });
  if (group.photographer) won.set("photographer", { members: [group.photographer.member], detail: `${fullNumber(group.photographer.count)} photos and videos` });
  if (group.wordsmith) won.set("wordsmith", { members: [group.wordsmith.member], detail: `${group.wordsmith.avgWords} words per message` });
  if (group.biggestFan) won.set("biggest-fan", { members: [group.biggestFan.fan], detail: `Liked ${fullNumber(group.biggestFan.likes)} of ${group.biggestFan.idol.name}'s messages` });
  if (group.bestDuo) won.set("best-duo", { members: [group.bestDuo.a, group.bestDuo.b], detail: `${fullNumber(group.bestDuo.likes)} likes traded` });
  if (group.mostMentioned) won.set("most-mentioned", { members: [group.mostMentioned.member], detail: `@mentioned ${fullNumber(group.mostMentioned.count)} times` });
  if (group.mostRepliedTo) won.set("most-replied-to", { members: [group.mostRepliedTo.member], detail: `${fullNumber(group.mostRepliedTo.count)} replies to their messages` });
  return AWARDS.map((award) => {
    const holder = won.get(award.id);
    return { award, members: holder?.members ?? [], detail: holder?.detail ?? null };
  });
}
