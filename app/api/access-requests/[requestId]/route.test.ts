// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ user: { id: "owner-1" } as { id: string } | null, rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.user } }) }, rpc: state.rpc }),
}));

const { POST } = await import("@/app/api/access-requests/[requestId]/route");
const requestId = "8f1c2b9e-1d2c-4f7a-9a1b-0c3d4e5f6a7b";

function call(body: unknown, id = requestId) {
  return POST(new Request(`https://databoard.example/api/access-requests/${id}`, { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ requestId: id }) });
}

describe("reviewing an access request", () => {
  beforeEach(() => {
    state.user = { id: "owner-1" };
    state.rpc.mockReset().mockResolvedValue({ error: null });
  });

  it("approves with the chosen GroupMe member", async () => {
    const response = await call({ approve: true, sourceMemberId: "777" });
    expect(response.status).toBe(200);
    expect(state.rpc).toHaveBeenCalledWith("review_access_request", { p_request_id: requestId, p_approve: true, p_source_member_id: "777" });
  });

  it("won't approve without a GroupMe member", async () => {
    const response = await call({ approve: true });
    expect(response.status).toBe(400);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("rejects without sending a member", async () => {
    await call({ approve: false, sourceMemberId: "777" });
    expect(state.rpc).toHaveBeenCalledWith("review_access_request", { p_request_id: requestId, p_approve: false, p_source_member_id: null });
  });

  it("refuses a malformed body or id", async () => {
    expect((await call({ approve: "yes" })).status).toBe(400);
    expect((await call({ approve: false }, "not-a-uuid")).status).toBe(404);
  });

  it("passes on the owner-only rule from the database", async () => {
    state.rpc.mockResolvedValue({ error: { code: "42501", message: "Only the group owner can approve access requests." } });
    const response = await call({ approve: false });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Only the group owner can approve access requests." });
  });

  it("needs a signed-in user", async () => {
    state.user = null;
    expect((await call({ approve: false })).status).toBe(401);
  });
});
