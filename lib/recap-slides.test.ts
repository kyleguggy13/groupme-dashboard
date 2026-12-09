import { describe, expect, it } from "vitest";
import { demoMemberRecap, demoRecap } from "@/lib/demo-recap";
import { mapMemberRecapPayload, mapRecapPayload } from "@/lib/recap-data";
import { buildMemberRecapSlides, buildRecapSlides, formatHour, memberAwards, ordinal, wordComparison } from "@/lib/recap-slides";
import type { GroupRecap, MemberRecap } from "@/lib/types";

const options = { groupName: "The Day Ones", canImport: true };
const kinds = (recap: GroupRecap, canImport = true) => buildRecapSlides(recap, { ...options, canImport }).map((slide) => slide.kind);

describe("buildRecapSlides", () => {
  it("tells the full story in order when every stat is available", () => {
    expect(kinds(demoRecap)).toEqual([
      "intro", "messages", "months", "busiest-day", "rhythm", "streak", "owls", "mvps",
      "top-message", "reactions", "media", "words", "fans", "conversation", "eras", "outro",
    ]);
  });

  it("computes year-over-year growth only when there is a previous year", () => {
    const messages = buildRecapSlides(demoRecap, options).find((slide) => slide.kind === "messages");
    expect(messages).toMatchObject({ growth: expect.closeTo(0.18, 2), previousLabel: "2025" });
    const noPrevious = buildRecapSlides({ ...demoRecap, previousTotals: null }, options).find((slide) => slide.kind === "messages");
    expect(noPrevious).toMatchObject({ growth: null, previousLabel: null });
  });

  it("skips the extra slides for an old import and nudges admins to re-import", () => {
    const old = { ...demoRecap, metricsVersion: 1 };
    const admin = kinds(old, true);
    expect(admin).not.toContain("media");
    expect(admin).not.toContain("words");
    expect(admin).not.toContain("fans");
    expect(admin).not.toContain("conversation");
    expect(admin.at(-2)).toBe("unlock");
    expect(kinds(old, false)).not.toContain("unlock");
  });

  it("still makes a short story for an empty period", () => {
    const empty = mapRecapPayload({} as Parameters<typeof mapRecapPayload>[0], { label: "2019", kind: "year" });
    expect(kinds(empty, false)).toEqual(["intro", "messages", "outro"]);
  });

  it("leads the reactions slide with likes and picks the go-to reaction from emoji only", () => {
    const slide = buildRecapSlides(demoRecap, options).find((item) => item.kind === "reactions");
    expect(slide).toMatchObject({ likes: 15820, total: 7120, title: "15,820 likes. Top reaction: ❤️" });
    expect(slide && "reactions" in slide && slide.reactions.map((row) => row.label)).toEqual(["❤️", "😂", "🔥"]);
    const outro = buildRecapSlides(demoRecap, options).find((item) => item.kind === "outro");
    expect(outro && "stats" in outro && outro.stats.find((stat) => stat.label === "Top reaction")?.value).toBe("❤️");
  });

  it("keeps the reactions slide for likes alone, and drops the empty half", () => {
    const likesOnly = { ...demoRecap, totals: { ...demoRecap.totals, reactions: 0 }, topReactions: [] };
    const slide = buildRecapSlides(likesOnly, options).find((item) => item.kind === "reactions");
    expect(slide).toMatchObject({ likes: 15820, total: 0, reactions: [], title: "15,820 likes" });
    const emojiOnly = { ...demoRecap, totals: { ...demoRecap.totals, plainLikes: 0 } };
    expect(buildRecapSlides(emojiOnly, options).find((item) => item.kind === "reactions")).toMatchObject({ likes: 0, title: "Top reaction: ❤️" });
  });

  it("never describes the top message's content, only its shape", () => {
    const slide = buildRecapSlides(demoRecap, options).find((item) => item.kind === "top-message");
    expect(slide).toMatchObject({ hint: "4 words, plus a photo.", likes: 7 });
  });
});

describe("recap formatting", () => {
  it("names hours the way people say them", () => {
    expect(formatHour(0)).toBe("midnight");
    expect(formatHour(12)).toBe("noon");
    expect(formatHour(21)).toBe("9 PM");
  });

  it("compares word counts to novels or pages", () => {
    expect(wordComparison(412_870)).toBe("That's about 4.6 novels.");
    expect(wordComparison(2_750)).toBe("That's about 10 pages of a novel.");
  });
});

describe("mapRecapPayload", () => {
  it("pads hourly buckets", () => {
    const recap = mapRecapPayload({ top_reactions: [{ key: "🔥", count: 4 }], by_hour: [1, 2] } as Parameters<typeof mapRecapPayload>[0], { label: "2026", kind: "year" });
    expect(recap.topReactions).toEqual([{ label: "🔥", count: 4 }]);
    expect(recap.byHour).toHaveLength(24);
    expect(recap.byHour.slice(0, 3)).toEqual([1, 2, 0]);
  });

  it("takes plain likes out of reactions when the RPC still counts them together", () => {
    const recap = mapRecapPayload({
      totals: { messages: 10, likes: 3487, reactions: 3487 },
      top_reactions: [{ key: "Like", count: 2800 }, { key: "emoji", count: 60 }, { key: "🤣", count: 328 }, { key: "❤️", count: 256 }],
    } as Parameters<typeof mapRecapPayload>[0], { label: "2026", kind: "year" });
    expect(recap.topReactions).toEqual([{ label: "🤣", count: 328 }, { label: "❤️", count: 256 }]);
    expect(recap.totals).toMatchObject({ likes: 3487, plainLikes: 2860, reactions: 627 });
  });

  it("uses the RPC's own split when it sends plain_likes", () => {
    const recap = mapRecapPayload({
      totals: { messages: 10, likes: 3487, plain_likes: 2860, reactions: 627 },
      top_reactions: [{ key: "🤣", count: 328 }, { key: "❤️", count: 256 }],
    } as Parameters<typeof mapRecapPayload>[0], { label: "2026", kind: "year" });
    expect(recap.totals).toMatchObject({ plainLikes: 2860, reactions: 627 });
    expect(recap.topReactions[0]).toEqual({ label: "🤣", count: 328 });
  });

  it("puts GroupMe photos on members that have one", () => {
    const photos = new Map([["u1", "https://i.groupme.com/1x1.png.a"]]);
    const recap = mapRecapPayload({
      top_posters: [{ member_id: "u1", display_name: "Kyle", messages: 9, likes: 2 }, { member_id: "u2", display_name: "Kai", messages: 3, likes: 1 }],
      biggest_fan: { fan: { member_id: "u2", display_name: "Kai" }, idol: { member_id: "u1", display_name: "Kyle" }, likes: 4 },
    } as Parameters<typeof mapRecapPayload>[0], { label: "2026", kind: "year" }, photos);
    expect(recap.topPosters.map((row) => row.member.avatarUrl)).toEqual(["https://i.groupme.com/1x1.png.a", null]);
    expect(recap.biggestFan?.idol.avatarUrl).toBe("https://i.groupme.com/1x1.png.a");
    expect(recap.biggestFan?.fan.avatarUrl).toBeNull();
  });
});

describe("buildMemberRecapSlides", () => {
  const alex = demoMemberRecap("alex")!;
  const memberKinds = (recap: MemberRecap, group: GroupRecap | null = demoRecap, canImport = true) =>
    buildMemberRecapSlides(recap, { ...options, canImport, group }).map((slide) => slide.kind);

  it("tells a member's own story in order, in the second person", () => {
    expect(memberKinds(alex)).toEqual([
      "intro", "you-messages", "months", "busiest-day", "rhythm", "streak", "top-message",
      "reactions", "you-fans", "you-conversation", "media", "words", "you-awards", "outro",
    ]);
    expect(buildMemberRecapSlides(alex, { ...options, group: demoRecap }).every((slide) => slide.personal)).toBe(true);
  });

  it("shows share of the chat and rank", () => {
    const slide = buildMemberRecapSlides(alex, { ...options, group: demoRecap }).find((item) => item.kind === "you-messages");
    expect(slide).toMatchObject({ messages: 7254, rank: { position: 3, of: 8 }, previousLabel: "2025" });
    expect(slide && "share" in slide && slide.share).toBeCloseTo(7254 / 48659, 4);
  });

  it("finds the group awards that went to the member", () => {
    expect(memberAwards("alex", demoRecap).map((award) => award.label)).toEqual(["3rd most messages", "Biggest fan"]);
    expect(memberAwards("maya", demoRecap).map((award) => award.label)).toEqual(["2nd most messages", "Most loved", "Most-liked message", "Most replied to"]);
    expect(memberAwards("casey", demoRecap)).toEqual([]);
    expect(memberKinds(demoMemberRecap("casey")!)).not.toContain("you-awards");
    expect(memberKinds(alex, null)).not.toContain("you-awards");
  });

  it("skips the extra slides for an old import", () => {
    const old = { ...alex, metricsVersion: 1 };
    const kinds = memberKinds(old, null, false);
    for (const kind of ["you-fans", "you-conversation", "media", "words"]) expect(kinds).not.toContain(kind);
    expect(memberKinds(old, null, true).at(-2)).toBe("unlock");
  });

  it("still makes a short story for a quiet member", () => {
    const quiet = mapMemberRecapPayload({ totals: { messages: 1 }, group_totals: { messages: 40, members: 5 }, busiest_day: { date: "2026-02-01", messages: 1 } } as Parameters<typeof mapMemberRecapPayload>[0], { label: "2026", kind: "year" }, { member_id: "u1", display_name: "Kyle" });
    expect(memberKinds(quiet, null, false)).toEqual(["intro", "you-messages", "rhythm", "outro"]);
  });

  it("notes a night owl's hours on the rhythm slide", () => {
    const owl = { ...alex, totals: { ...alex.totals, night: Math.round(alex.totals.messages * 0.3) } };
    const slide = buildMemberRecapSlides(owl, { ...options, group: null }).find((item) => item.kind === "rhythm");
    expect(slide).toMatchObject({ chip: "🦉 30% of your messages after midnight" });
  });

  it("stars the member on the closing card", () => {
    const outro = buildMemberRecapSlides(alex, { ...options, group: demoRecap }).at(-1);
    expect(outro).toMatchObject({ kind: "outro", featured: { label: "Starring", member: { id: "alex" } } });
    expect(outro && "stats" in outro && outro.stats.find((stat) => stat.label === "Chat rank")?.value).toBe("#3 of 8");
  });

  it("names places the way people say them", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st"]);
  });
});

describe("mapMemberRecapPayload", () => {
  it("maps the member's stats and splits plain likes from emoji", () => {
    const recap = mapMemberRecapPayload({
      metrics_version: 2,
      year: 2026,
      member: { member_id: "u2", display_name: "Maya" },
      totals: { messages: 3, likes: 4, plain_likes: 2, reactions: 2, active_days: 3, words: 16, photos: 1, videos: 1, night: 1, early: 0, likes_given: 2, mentions: 1, replies: 2 },
      group_totals: { messages: 5, members: 3, words: 26 },
      rank: { messages: 1, likes: 1, of: 3 },
      previous_totals: { messages: 1, likes: 0 },
      top_reactions: [{ key: "❤️", count: 1 }, { key: "😂", count: 1 }],
      biggest_fan: { member_id: "u1", display_name: "Kyle", count: 2 },
      favorite_member: { member_id: "u1", display_name: "Kyle", count: 1 },
      reply_partner: null,
    } as Parameters<typeof mapMemberRecapPayload>[0], { label: "2026", kind: "year" }, { member_id: "u2", display_name: "Unknown member" }, new Map([["u2", "https://i.groupme.com/1x1.png.b"]]));
    expect(recap.member.avatarUrl).toBe("https://i.groupme.com/1x1.png.b");
    expect(recap.member).toMatchObject({ id: "u2", name: "Maya" });
    expect(recap.totals).toMatchObject({ messages: 3, likes: 4, plainLikes: 2, reactions: 2, likesGiven: 2, mentions: 1, replies: 2 });
    expect(recap.rank).toEqual({ messages: 1, likes: 1, of: 3 });
    expect(recap.biggestFan).toMatchObject({ member: { name: "Kyle" }, count: 2 });
    expect(recap.replyPartner).toBeNull();
    expect(recap.byHour).toHaveLength(24);
  });
});
