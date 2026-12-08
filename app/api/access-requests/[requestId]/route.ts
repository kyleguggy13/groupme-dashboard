import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

type Review = { approve?: unknown; sourceMemberId?: unknown };

/** The group owner approves a request with the person's GroupMe member, or rejects it. */
export async function POST(request: Request, { params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const body = (await request.json().catch(() => null)) as Review | null;
  if (!body || typeof body.approve !== "boolean") return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });
  const sourceMemberId = body.approve ? body.sourceMemberId : null;
  if (body.approve && (typeof sourceMemberId !== "string" || sourceMemberId.length === 0 || sourceMemberId.length > 64)) {
    return NextResponse.json({ error: "Choose which GroupMe member this person is." }, { status: 400 });
  }
  if (isDemoMode) return NextResponse.json({ ok: true });
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return NextResponse.json({ error: "Access request not found." }, { status: 404 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { error } = await supabase.rpc("review_access_request", { p_request_id: requestId, p_approve: body.approve, p_source_member_id: sourceMemberId });
  if (error) {
    const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : error.code === "22023" ? 400 : 409;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ ok: true });
}
