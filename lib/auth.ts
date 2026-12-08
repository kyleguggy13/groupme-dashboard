import { redirect } from "next/navigation";
import { cache } from "react";
import { demoViewer } from "@/lib/demo-data";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { MemberRole, Viewer } from "@/lib/types";

type MembershipRow = {
  role: MemberRole;
  source_member_id: string | null;
  groups: { id: string; name: string; timezone: string } | Array<{ id: string; name: string; timezone: string }>;
};

type UserMetadata = { full_name?: string; name?: string; avatar_url?: string };

/**
 * The signed-in viewer and their active group membership.
 * Cached per request so the dashboard layout and page share a single lookup.
 * getClaims() verifies the session JWT locally when the project uses asymmetric
 * signing keys, avoiding a round trip to the Auth server.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  if (isDemoMode) return demoViewer;
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/login");

  const { data, error } = await supabase
    .from("memberships")
    .select("role, source_member_id, groups!inner(id, name, timezone)")
    .eq("user_id", claims.sub)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load membership: ${error.message}`);
  if (!data) redirect("/unauthorized");

  const row = data as unknown as MembershipRow;
  const group = Array.isArray(row.groups) ? row.groups[0] : row.groups;
  const metadata = (claims.user_metadata ?? {}) as UserMetadata;
  const email = typeof claims.email === "string" ? claims.email : "";
  return {
    id: claims.sub,
    name: metadata.full_name || metadata.name || email.split("@")[0] || "Member",
    email,
    avatarUrl: metadata.avatar_url ?? null,
    role: row.role,
    sourceMemberId: row.source_member_id,
    groupId: group.id,
    groupName: group.name,
    groupTimezone: group.timezone,
  };
});
