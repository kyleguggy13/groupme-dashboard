// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeLinkIntent, LINK_COOKIE } from "@/lib/groupme-link";

const state = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  user: { id: "user-1" } as { id: string } | null,
  rpc: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "groupme_link" && state.cookie ? { name, value: state.cookie } : undefined) }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.user } }) }, rpc: state.rpc }),
}));

const { GET } = await import("@/app/auth/groupme/callback/route");
const fetchMock = vi.fn();

function call(query: string) {
  return GET(new Request(`https://harebim.example/auth/groupme/callback${query}`));
}

describe("GroupMe callback", () => {
  beforeEach(() => {
    vi.stubEnv("GROUPME_LINK_SECRET", "test-secret");
    vi.stubGlobal("fetch", fetchMock);
    state.user = { id: "user-1" };
    state.cookie = encodeLinkIntent({ userId: "user-1", groupId: "group-1", issuedAt: Date.now() }, "test-secret");
    state.rpc.mockReset().mockResolvedValue({ error: null });
    fetchMock.mockReset().mockResolvedValue(new Response('{"response":{"id":"777","name":"Jo"}}'));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("records a pending link and redirects to a URL without the token", async () => {
    const response = await call("?access_token=tok-123");
    expect(state.rpc).toHaveBeenCalledWith("request_groupme_link", { p_group_id: "group-1", p_source_user_id: "777", p_groupme_name: "Jo" });
    const location = response.headers.get("location")!;
    expect(new URL(location).pathname + new URL(location).search).toBe("/admin?groupme=pending");
    expect(location).not.toContain("tok-123");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("set-cookie")).toContain(`${LINK_COOKIE}=;`);
  });

  it("sends the token to GroupMe only in a header", async () => {
    await call("?access_token=tok-123");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain("tok-123");
    expect((init.headers as Record<string, string>)["X-Access-Token"]).toBe("tok-123");
  });

  it("never puts the token in the response", async () => {
    const response = await call("?access_token=tok-123");
    const everything = JSON.stringify([...response.headers.entries()]) + (await response.text());
    expect(everything).not.toContain("tok-123");
  });

  it("refuses a token when this user didn't start the link", async () => {
    state.cookie = encodeLinkIntent({ userId: "someone-else", groupId: "group-1", issuedAt: Date.now() }, "test-secret");
    const response = await call("?access_token=tok-123");
    expect(response.headers.get("location")).toContain("groupme=expired");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("refuses a token with no link cookie", async () => {
    state.cookie = undefined;
    const response = await call("?access_token=tok-123");
    expect(response.headers.get("location")).toContain("groupme=expired");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends signed-out visitors to sign in without using the token", async () => {
    state.user = null;
    const response = await call("?access_token=tok-123");
    expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a missing token as a cancelled sign-in", async () => {
    const response = await call("");
    expect(response.headers.get("location")).toContain("groupme=cancelled");
  });

  it("reports when GroupMe rejects the token", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    const response = await call("?access_token=tok-123");
    expect(response.headers.get("location")).toContain("groupme=failed");
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("reports a GroupMe account that isn't in the group", async () => {
    state.rpc.mockResolvedValue({ error: { code: "23503", message: "That GroupMe account is not in this group's export." } });
    const response = await call("?access_token=tok-123");
    expect(response.headers.get("location")).toContain("groupme=not-in-group");
  });
});
