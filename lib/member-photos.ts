import { cache } from "react";
import { groupmePhoto } from "@/lib/groupme-photo";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "@/lib/types";

/**
 * GroupMe profile photos for the viewer's group, by GroupMe user id. Members without a
 * photo are left out. Never rejects: a failed read gives an empty map, so pages fall back
 * to initials (and callers can start it alongside an RPC without awaiting it on error paths).
 */
export const getMemberPhotos = cache(async (viewer: Viewer): Promise<Map<string, string>> => {
  const photos = new Map<string, string>();
  if (isDemoMode) return photos;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("source_members")
      .select("source_user_id,avatar_url")
      .eq("group_id", viewer.groupId)
      .not("avatar_url", "is", null);
    if (error) {
      console.error("Member photos read failed", { code: error.code, message: error.message });
      return photos;
    }
    for (const row of data ?? []) {
      const url = groupmePhoto(row.avatar_url);
      if (url) photos.set(String(row.source_user_id), url);
    }
  } catch (cause) {
    console.error("Member photos read failed", cause);
  }
  return photos;
});
