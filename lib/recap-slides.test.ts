import { describe, expect, it } from "vitest";
import { demoRecap } from "@/lib/demo-recap";
import { mapRecapPayload } from "@/lib/recap-data";
import { buildRecapSlides, formatHour, wordComparison } from "@/lib/recap-slides";
import type { GroupRecap } from "@/lib/types";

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
});
