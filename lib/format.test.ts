import { describe, expect, it } from "vitest";
import { labelReactions, reactionLabel, topPercent } from "@/lib/format";

describe("reaction labels", () => {
  it("shows GroupMe's plain like as Like and leaves emoji alone", () => {
    expect(reactionLabel("emoji")).toBe("Like");
    expect(reactionLabel("❤️")).toBe("❤️");
  });
  it("merges stored keys that share a label", () => {
    expect(labelReactions({ emoji: 5, Like: 2, "🔥": 1 })).toEqual({ Like: 7, "🔥": 1 });
  });
});

describe("topPercent", () => {
  it("never reports less than 1%", () => {
    expect(topPercent(3, 8)).toBe(38);
    expect(topPercent(1, 500)).toBe(1);
  });
});
