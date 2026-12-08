import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** The group owner approves or rejects a member's GroupMe link. */
export async function POST(request: Request, { params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const body = (await request.json().catch(() => null)) as { approve?: unknown } | null;
  if (!body || typeof body.approve !== "boolean") return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });
  if (!/^[0-9a-f-]{36}$/i.test(requestId) && !isDemoMode) return NextResponse.json({ error: "Link request not found." }, { status: 404 });
  if (isDemoMode) return NextResponse.json({ ok: true });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { error } = await supabase.rpc("review_groupme_link", { p_request_id: requestId, p_approve: body.approve });
  if (error) {
    const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 409;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ ok: true });
}
