import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { decodeLinkIntent, fetchGroupMeUser, LINK_COOKIE, linkSecret, outcomeForError, type LinkOutcome } from "@/lib/groupme-link";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * GroupMe redirects here with `?access_token=…` after the member signs in.
 * The token can read and send messages in all of the member's chats, so it is used once to
 * read their GroupMe id and then dropped: never stored, logged or passed on. The response is
 * a redirect to a clean URL so the token leaves the address bar and browser history.
 * The link itself stays pending until the group owner approves it.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const accessToken = url.searchParams.get("access_token");
  const cookieStore = await cookies();
  const intentCookie = cookieStore.get(LINK_COOKIE)?.value;

  const finish = (outcome: LinkOutcome | "login") => {
    const target = outcome === "login" ? "/login" : `/admin?groupme=${outcome}#groupme`;
    const response = NextResponse.redirect(new URL(target, url.origin), 303);
    response.cookies.set(LINK_COOKIE, "", { path: "/auth/groupme", maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };

  const secret = linkSecret();
  if (isDemoMode || !secret) return finish("unavailable");
  if (!accessToken) return finish("cancelled");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return finish("login");
  const intent = decodeLinkIntent(intentCookie, secret);
  if (!intent || intent.userId !== user.id) return finish("expired");

  const groupMeUser = await fetchGroupMeUser(accessToken);
  if (!groupMeUser) return finish("failed");

  const { error } = await supabase.rpc("request_groupme_link", { p_group_id: intent.groupId, p_source_user_id: groupMeUser.id, p_groupme_name: groupMeUser.name });
  if (error) return finish(outcomeForError(error));
  return finish("pending");
}
