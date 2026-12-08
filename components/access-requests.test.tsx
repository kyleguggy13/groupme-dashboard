import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccessRequests } from "@/components/access-requests";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const requests = [{ id: "r1", name: "Jamie Park", email: "jamie@example.com", avatarUrl: null, requestedAt: "2026-12-08T15:00:00Z" }];
const sources = [{ id: "s1", name: "Jamie" }, { id: "s2", name: "Sam" }];

describe("AccessRequests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps Approve off until a GroupMe member is chosen", () => {
    render(<AccessRequests requests={requests} sourceMembers={sources} />);
    expect(screen.getByRole("button", { name: "Approve Jamie Park" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("GroupMe member for Jamie Park"), { target: { value: "s1" } });
    expect(screen.getByRole("button", { name: "Approve Jamie Park" })).toBeEnabled();
  });

  it("sends the chosen member and clears the row", async () => {
    const fetchMock = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessRequests requests={requests} sourceMembers={sources} />);
    fireEvent.change(screen.getByLabelText("GroupMe member for Jamie Park"), { target: { value: "s2" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve Jamie Park" }));
    await waitFor(() => expect(screen.getByText("Nobody is waiting for access.")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith("/api/access-requests/r1", expect.objectContaining({ body: JSON.stringify({ approve: true, sourceMemberId: "s2" }) }));
  });

  it("shows the server's reason when approval fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":"That GroupMe member is already linked to another account."}', { status: 409 })));
    render(<AccessRequests requests={requests} sourceMembers={sources} />);
    fireEvent.change(screen.getByLabelText("GroupMe member for Jamie Park"), { target: { value: "s1" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve Jamie Park" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already linked");
    expect(screen.getByText("Jamie Park")).toBeInTheDocument();
  });
});
