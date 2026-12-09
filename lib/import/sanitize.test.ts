import { describe, expect, it } from "vitest";
import { reactionCounts, sanitizeRecord } from "@/lib/import/sanitize";

describe("sanitizeRecord", () => {
  it("keeps only message metadata, never text or attachment contents", () => {
    const result = sanitizeRecord({ id: "999999999999999999", user_id: "123", name: "Zoë", created_at: "2026-01-02T03:04:05Z", favorited_by: ["a", "b", "a"], reactions: [{ code: "❤️", user_ids: ["a", "b", "c"] }], text: "  secret message 🎉 ", attachments: [{ type: "image", url: "https://secret.example/img.png" }, { type: "emoji", charmap: [[1, 2]] }], avatar_url: "private" });
    expect(result.message).toEqual({
      source_message_id: "999999999999999999",
      source_user_id: "123",
      occurred_at: "2026-01-02T03:04:05.000Z",
      favorite_count: 3,
      reaction_counts: { "❤️": 3 },
      char_count: 16,
      word_count: 3,
      attachment_types: ["image"],
      liked_by: ["a", "b"],
      mentioned_user_ids: [],
      reply_to_message_id: null,
    });
    expect(JSON.stringify(result.message)).not.toMatch(/secret|https|avatar|favorited_by|charmap|"text"/);
    expect(result.member).toEqual({ id: "123", name: "Zoë", avatar_url: null });
  });

  it("keeps only a checked GroupMe profile photo on the member", () => {
    const base = { id: "m1", user_id: "1", name: "Kai", created_at: "2026-01-02T03:04:05Z" };
    expect(sanitizeRecord({ ...base, avatar_url: "http://i.groupme.com/640x640.jpeg.abc" }).member?.avatar_url).toBe("https://i.groupme.com/640x640.jpeg.abc");
    expect(sanitizeRecord({ ...base, avatar_url: "https://evil.example/640x640.jpeg" }).member?.avatar_url).toBeNull();
    expect(JSON.stringify(sanitizeRecord({ ...base, avatar_url: "https://i.groupme.com/1x1.png.abc" }).message)).not.toMatch(/https|avatar/);
  });

  it("keeps mentions, replies and allowlisted attachment kinds", () => {
    const result = sanitizeRecord({
      id: "m1", user_id: "1", created_at: "2026-01-02T03:04:05Z", text: null,
      attachments: [
        { type: "mentions", user_ids: ["7", 8, "7"], loci: [[0, 4]] },
        { type: "reply", reply_id: "m0", base_reply_id: "root", user_id: "7" },
        { type: "video", url: "https://v" },
        { type: "video", url: "https://v2" },
        { type: "split", token: "x" },
      ],
    });
    expect(result.message).toMatchObject({ char_count: 0, word_count: 0, attachment_types: ["video"], mentioned_user_ids: ["7", "8"], reply_to_message_id: "m0" });
  });

  it("sanitizes allowlisted events with apostrophes and Unicode", () => {
    const result = sanitizeRecord({ id: "evt-1", user_id: "system", created_at: 1767225600, event: { type: "group.name_change", data: { user: { id: "42", nickname: "Nikolai" }, name: "Josh ❤️'s Era" } } });
    expect(result.event?.display_value).toBe("Josh ❤️'s Era");
    expect(result.event?.actor_source_user_id).toBe("42");
  });

  it("rejects invalid records and ignores system chatter", () => {
    expect(sanitizeRecord({ id: "1", user_id: "2" }).warning).toBeTruthy();
    expect(sanitizeRecord({ id: "1", user_id: "system", created_at: "2026-01-01" })).toEqual({});
  });
});

describe("reactionCounts", () => {
  it("handles object and array export shapes", () => {
    expect(reactionCounts({ love: 2, laugh: 0 })).toEqual({ love: 2 });
    expect(reactionCounts([{ type: "fire", users: [1, 2] }, { type: "fire", count: 3 }])).toEqual({ fire: 5 });
    expect(reactionCounts([{ type: "emoji", user_ids: ["a", "b"] }, { type: "emoji", code: "❤️", user_ids: ["c"] }])).toEqual({ Like: 2, "❤️": 1 });
  });
});
