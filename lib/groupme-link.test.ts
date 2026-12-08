import { describe, expect, it, vi } from "vitest";
import { buildAuthorizeUrl, decodeLinkIntent, encodeLinkIntent, fetchGroupMeUser, LINK_COOKIE_MAX_AGE, outcomeForError, parseGroupMeUser } from "@/lib/groupme-link";

const secret = "test-secret";
const now = Date.UTC(2026, 11, 8, 12);

describe("GroupMe link intent cookie", () => {
  it("round-trips the user and group", () => {
    const value = encodeLinkIntent({ userId: "u1", groupId: "g1", issuedAt: now }, secret);
    expect(decodeLinkIntent(value, secret, now + 1000)).toEqual({ userId: "u1", groupId: "g1", issuedAt: now });
  });

  it("rejects a cookie signed with another secret or edited", () => {
    const value = encodeLinkIntent({ userId: "u1", groupId: "g1", issuedAt: now }, secret);
    expect(decodeLinkIntent(value, "other", now)).toBeNull();
    const [payload, signature] = value.split(".");
    const forged = Buffer.from(JSON.stringify({ u: "attacker", g: "g1", t: now, n: "x" })).toString("base64url");
    expect(decodeLinkIntent(`${forged}.${signature}`, secret, now)).toBeNull();
    expect(decodeLinkIntent(`${payload}.${signature}.extra`, secret, now)).toBeNull();
    expect(decodeLinkIntent(undefined, secret, now)).toBeNull();
  });

  it("expires after ten minutes", () => {
    const value = encodeLinkIntent({ userId: "u1", groupId: "g1", issuedAt: now }, secret);
    expect(decodeLinkIntent(value, secret, now + LINK_COOKIE_MAX_AGE * 1000 + 1)).toBeNull();
  });
});

describe("GroupMe user parsing", () => {
  it("reads the id and name from the response envelope", () => {
    expect(parseGroupMeUser('{"response":{"id":"123","user_id":"123","name":"Ron Swanson","email":"x"},"meta":{"code":200}}')).toEqual({ id: "123", name: "Ron Swanson" });
  });

  it("reads a bare body as documented and keeps long numeric ids exact", () => {
    expect(parseGroupMeUser('{"id": 12345678901234567890, "name": " Sam "}')).toEqual({ id: "12345678901234567890", name: "Sam" });
  });

  it("rejects bodies without a usable id", () => {
    expect(parseGroupMeUser("not json")).toBeNull();
    expect(parseGroupMeUser('{"response":{"name":"No id"}}')).toBeNull();
    expect(parseGroupMeUser('{"response":{"id":"../../etc"}}')).toBeNull();
  });
});

describe("fetchGroupMeUser", () => {
  it("sends the token in a header, never in the URL", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"response":{"id":"42","name":"Jo"}}', { status: 200 }));
    await expect(fetchGroupMeUser("secret-token", fetchImpl as unknown as typeof fetch)).resolves.toEqual({ id: "42", name: "Jo" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.groupme.com/v3/users/me");
    expect(url).not.toContain("secret-token");
    expect((init.headers as Record<string, string>)["X-Access-Token"]).toBe("secret-token");
  });

  it("returns null when GroupMe refuses the token", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 401 }));
    await expect(fetchGroupMeUser("bad", fetchImpl as unknown as typeof fetch)).resolves.toBeNull();
  });
});

describe("authorize URL and errors", () => {
  it("builds GroupMe's sign-in URL", () => {
    expect(buildAuthorizeUrl("abc 123")).toBe("https://oauth.groupme.com/oauth/authorize?client_id=abc+123");
  });

  it("maps database errors to settings messages", () => {
    expect(outcomeForError({ code: "23503" })).toBe("not-in-group");
    expect(outcomeForError({ code: "23505", message: "That GroupMe account is already linked to another member." })).toBe("taken");
    expect(outcomeForError({ code: "23505", message: "Your account is already linked to that GroupMe account." })).toBe("already-linked");
    expect(outcomeForError({ code: "XX000" })).toBe("failed");
  });
});
