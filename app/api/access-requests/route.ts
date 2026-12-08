import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** A signed-in Google account with no access asks the group owner to let them in. */
export async function POST(request: Request) {
  const back = (state: string) => NextResponse.redirect(new URL(`/unauthorized?request=${state}`, request.url), 303);
  if (isDemoMode) return back("sent");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url), 303);
  const { error } = await supabase.rpc("request_group_access");
  if (error?.message === "You already have access.") return NextResponse.redirect(new URL("/", request.url), 303);
  if (error) return back("failed");
  return back("sent");
}
