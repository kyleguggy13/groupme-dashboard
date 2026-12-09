import { describe, expect, it } from "vitest";
import { AWARDS, awardHolders } from "@/lib/awards";
import { demoRecap } from "@/lib/demo-recap";
import { memberAwards } from "@/lib/recap-slides";

describe("awardHolders", () => {
  it("lists every award once, in order", () => {
    const rows = awardHolders(demoRecap);
    expect(rows.map((row) => row.award.id)).toEqual(AWARDS.map((award) => award.id));
    expect(new Set(AWARDS.map((award) => award.id)).size).toBe(AWARDS.length);
  });

  it("names the holders the member Recaps name", () => {
    const rows = awardHolders(demoRecap);
    for (const row of rows) {
      for (const member of row.members) {
        expect(memberAwards(member.id, demoRecap).map((award) => award.label)).toContain(row.award.label);
      }
    }
    expect(rows.find((row) => row.award.id === "best-duo")?.members).toHaveLength(2);
  });

  it("leaves an award empty when nobody earned it", () => {
    const rows = awardHolders({ ...demoRecap, photographer: null, topPosters: demoRecap.topPosters.slice(0, 1) });
    expect(rows.find((row) => row.award.id === "photographer")).toMatchObject({ members: [], detail: null });
    expect(rows.find((row) => row.award.id === "second")?.members).toEqual([]);
    expect(rows.find((row) => row.award.id === "mvp")?.members).toHaveLength(1);
  });
});
