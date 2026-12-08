import { NextResponse } from "next/server";
import { buildAuthorizeUrl, encodeLinkIntent, groupMeClientId, LINK_COOKIE, LINK_COOKIE_MAX_AGE, linkSecret } from "@/lib/groupme-link";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const settings = (origin: string, outcome: string) => NextResponse.redirect(new URL(`/admin?groupme=${outcome}#groupme`, origin), 303);

/**
 * Starts "Link your GroupMe": remembers who asked in a short-lived signed cookie and sends
 * the browser to GroupMe's sign-in page. POST only, so another site cannot start it.
 */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const clientId = groupMeClientId();
  const secret = linkSecret();
  if (isDemoMode || !clientId || !secret) return settings(origin, "unavailable");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", origin), 303);
  const { data: membership } = await supabase.from("memberships").select("group_id").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
  if (!membership) return NextResponse.redirect(new URL("/unauthorized", origin), 303);

  const response = NextResponse.redirect(buildAuthorizeUrl(clientId), 303);
  response.cookies.set(LINK_COOKIE, encodeLinkIntent({ userId: user.id, groupId: membership.group_id, issuedAt: Date.now() }, secret), {
    httpOnly: true,
    secure: origin.startsWith("https:"),
    sameSite: "lax",
    path: "/auth/groupme",
    maxAge: LINK_COOKIE_MAX_AGE,
  });
  return response;
}
