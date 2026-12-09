import { describe, expect, it } from "vitest";
import { emojiReactions, isPlainLike, labelReactions, reactionLabel, topEmojiReaction, topPercent } from "@/lib/format";

describe("reaction labels", () => {
  it("shows GroupMe's plain like as Like and leaves emoji alone", () => {
    expect(reactionLabel("emoji")).toBe("Like");
    expect(reactionLabel("❤️")).toBe("❤️");
  });
  it("merges stored keys that share a label", () => {
    expect(labelReactions({ emoji: 5, Like: 2, "🔥": 1 })).toEqual({ Like: 7, "🔥": 1 });
  });
  it("keeps plain likes out of emoji reactions", () => {
    expect(isPlainLike("emoji")).toBe(true);
    expect(isPlainLike("Like")).toBe(true);
    expect(isPlainLike("👍")).toBe(false);
    expect(emojiReactions({ emoji: 5, Like: 900, "❤️": 3, "🔥": 1 })).toEqual({ "❤️": 3, "🔥": 1 });
  });
  it("picks the top emoji reaction even when likes outnumber it", () => {
    expect(topEmojiReaction({ Like: 83146, "❤️": 1478, "🤣": 653 })).toBe("❤️");
    expect(topEmojiReaction({ Like: 10 })).toBeNull();
    expect(topEmojiReaction({})).toBeNull();
  });
});

describe("topPercent", () => {
  it("never reports less than 1%", () => {
    expect(topPercent(3, 8)).toBe(38);
    expect(topPercent(1, 500)).toBe(1);
  });
});
