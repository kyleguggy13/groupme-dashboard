import { describe, expect, it } from "vitest";
import { dropDeadPhotos } from "@/lib/import/check-photos";
import { groupmeThumbnail } from "@/lib/groupme-photo";

const member = (id: string, avatar_url: string | null) => ({ source_user_id: id, display_name: id, message_count: 1, avatar_url });

describe("dropDeadPhotos", () => {
  it("drops photos whose thumbnail fails and keeps the rest", async () => {
    const results: Record<string, boolean | null> = {
      "https://i.groupme.com/1x1.jpeg.live.avatar": true,
      "https://i.groupme.com/1x1.jpeg.dead.avatar": false,
      "https://i.groupme.com/1x1.jpeg.slow.avatar": null,
    };
    const checked: string[] = [];
    const members = await dropDeadPhotos(
      [member("a", "https://i.groupme.com/1x1.jpeg.live"), member("b", "https://i.groupme.com/1x1.jpeg.dead"), member("c", "https://i.groupme.com/1x1.jpeg.slow"), member("d", null)],
      async (url) => { checked.push(url); return results[url]; },
    );
    expect(members.map((item) => item.avatar_url)).toEqual(["https://i.groupme.com/1x1.jpeg.live", null, "https://i.groupme.com/1x1.jpeg.slow", null]);
    expect(checked).toHaveLength(3);
  });
});

describe("groupmeThumbnail", () => {
  it("adds .avatar once", () => {
    expect(groupmeThumbnail("https://i.groupme.com/1x1.jpeg.abc")).toBe("https://i.groupme.com/1x1.jpeg.abc.avatar");
    expect(groupmeThumbnail("https://i.groupme.com/1x1.jpeg.abc.avatar")).toBe("https://i.groupme.com/1x1.jpeg.abc.avatar");
  });
});
