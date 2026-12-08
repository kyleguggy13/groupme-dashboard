import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

type MemberPatch = { role?: string; sourceMemberId?: string | null };

/** Changes a membership's role (owner only) or its linked GroupMe identity (owner or admin). */
export async function PATCH(request: Request, { params }: { params: Promise<{ membershipId: string }> }) {
  const { membershipId } = await params;
  const body = (await request.json().catch(() => null)) as MemberPatch | null;
  const changesRole = body?.role !== undefined;
  const changesSource = body !== null && "sourceMemberId" in body;
  if (!body || changesRole === changesSource) return NextResponse.json({ error: "Send either a role or a GroupMe identity." }, { status: 400 });
  if (changesRole && !["owner", "admin", "member"].includes(body.role!)) return NextResponse.json({ error: "Choose a valid role." }, { status: 400 });
  if (changesSource && body.sourceMemberId !== null && (typeof body.sourceMemberId !== "string" || body.sourceMemberId.length === 0 || body.sourceMemberId.length > 64)) {
    return NextResponse.json({ error: "Choose a valid GroupMe member." }, { status: 400 });
  }
  if (isDemoMode) return NextResponse.json({ ok: true });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { error } = changesRole
    ? await supabase.rpc("set_member_role", { p_membership_id: membershipId, p_role: body.role })
    : await supabase.rpc("set_member_source", { p_membership_id: membershipId, p_source_member_id: body.sourceMemberId ?? null });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ ok: true });
}
