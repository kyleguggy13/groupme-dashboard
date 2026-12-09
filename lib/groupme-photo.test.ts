import { describe, expect, it } from "vitest";
import { groupmePhoto } from "@/lib/groupme-photo";

describe("groupmePhoto", () => {
  it("keeps i.groupme.com photos and upgrades http", () => {
    expect(groupmePhoto("https://i.groupme.com/1024x1024.jpeg.a5b09ad5846a44b1aa83cd8ddae419b6")).toBe("https://i.groupme.com/1024x1024.jpeg.a5b09ad5846a44b1aa83cd8ddae419b6");
    expect(groupmePhoto("http://i.groupme.com/640x640.jpeg.abc")).toBe("https://i.groupme.com/640x640.jpeg.abc");
  });

  it("drops the query and hash", () => {
    expect(groupmePhoto("https://i.groupme.com/1x1.png.abc?token=secret#x")).toBe("https://i.groupme.com/1x1.png.abc");
  });

  it("rejects other hosts, schemes and values", () => {
    for (const value of [
      "https://i.groupme.com.evil.com/1x1.png",
      "https://evil.com/i.groupme.com/1x1.png",
      "https://user:pass@i.groupme.com/1x1.png",
      "https://i.groupme.com:8443/1x1.png",
      "https://i.groupme.com/",
      "javascript:alert(1)",
      "private",
      "",
      null,
      undefined,
      42,
      `https://i.groupme.com/${"a".repeat(300)}`,
    ]) expect(groupmePhoto(value)).toBeNull();
  });
});
