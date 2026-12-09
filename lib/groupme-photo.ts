const GROUPME_IMAGE_HOST = "i.groupme.com";
const MAX_PHOTO_URL = 300;

/**
 * A GroupMe profile photo URL, or null. Only i.groupme.com images are kept (older exports
 * use http://, which is upgraded); the query and hash are dropped. next.config allows this host.
 */
export function groupmePhoto(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > MAX_PHOTO_URL) return null;
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.hostname !== GROUPME_IMAGE_HOST || url.username || url.password || url.port) return null;
    if (url.pathname.length < 2) return null;
    return `https://${GROUPME_IMAGE_HOST}${url.pathname}`;
  } catch {
    return null;
  }
}

/** GroupMe's 60×60 thumbnail of a photo (about 2 KB): the same URL with ".avatar" added. */
export function groupmeThumbnail(photo: string): string {
  return /\.(avatar|preview|large)$/.test(photo) ? photo : `${photo}.avatar`;
}
