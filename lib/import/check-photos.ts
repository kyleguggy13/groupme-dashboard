import { groupmeThumbnail } from "@/lib/groupme-photo";
import type { DetectedMember } from "@/lib/import/types";

/** true when the image loads, false when it fails, null when it takes too long to tell. */
export type ImageLoader = (url: string) => Promise<boolean | null>;

const CHECK_TIMEOUT_MS = 6000;

/** Loads an image in the browser. Cross-origin images load without CORS, so GroupMe's host works. */
export const loadImage: ImageLoader = (url) => new Promise((resolve) => {
  const image = new Image();
  const timer = setTimeout(() => { image.src = ""; resolve(null); }, CHECK_TIMEOUT_MS);
  image.onload = () => { clearTimeout(timer); resolve(true); };
  image.onerror = () => { clearTimeout(timer); resolve(false); };
  image.src = url;
});

/**
 * GroupMe keeps links to photos it has since deleted; those return AccessDenied. Each photo's
 * small thumbnail is loaded once, and links that fail are dropped so the member shows initials.
 * A check that times out keeps the link (the avatar still falls back to initials if it fails).
 */
export async function dropDeadPhotos(members: DetectedMember[], load: ImageLoader = loadImage): Promise<DetectedMember[]> {
  return Promise.all(members.map(async (member) => {
    if (!member.avatar_url) return member;
    return (await load(groupmeThumbnail(member.avatar_url))) === false ? { ...member, avatar_url: null } : member;
  }));
}
