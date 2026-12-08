import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * GroupMe account linking.
 *
 * GroupMe only offers implicit OAuth: after sign-in it redirects to the registered
 * callback with `?access_token=…`. That token has full access to the user's GroupMe
 * account and no scopes, so it is used once, server side, to read the user's GroupMe
 * id, then dropped. It is never stored, logged or sent to the browser.
 */

export const GROUPME_AUTHORIZE_URL = "https://oauth.groupme.com/oauth/authorize";
export const GROUPME_ME_URL = "https://api.groupme.com/v3/users/me";
export const LINK_COOKIE = "groupme_link";
export const LINK_COOKIE_MAX_AGE = 10 * 60;
export const CALLBACK_PATH = "/auth/groupme/callback";

export function groupMeClientId(): string | null {
  const id = process.env.GROUPME_CLIENT_ID?.trim();
  return id ? id : null;
}

export function buildAuthorizeUrl(clientId: string): string {
  const url = new URL(GROUPME_AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  return url.toString();
}

/**
 * GroupMe's implicit flow has no `state` parameter, so the start route sets a short-lived,
 * signed, httpOnly cookie naming the user and group, and the callback only accepts a token
 * when that cookie matches the signed-in user. This stops another site from linking a
 * GroupMe account to someone's dashboard account without them starting the flow.
 */
export interface LinkIntent { userId: string; groupId: string; issuedAt: number }

function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function encodeLinkIntent(intent: LinkIntent, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ u: intent.userId, g: intent.groupId, t: intent.issuedAt, n: randomBytes(9).toString("base64url") })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function decodeLinkIntent(value: string | undefined, secret: string, now = Date.now()): LinkIntent | null {
  if (!value) return null;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { u?: unknown; g?: unknown; t?: unknown };
    if (typeof data.u !== "string" || typeof data.g !== "string" || typeof data.t !== "number") return null;
    if (now - data.t > LINK_COOKIE_MAX_AGE * 1000 || data.t > now + 60_000) return null;
    return { userId: data.u, groupId: data.g, issuedAt: data.t };
  } catch {
    return null;
  }
}

/** The cookie signing secret. Server only; the service-role key is already a server-only secret. */
export function linkSecret(): string | null {
  return process.env.GROUPME_LINK_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
}

export interface GroupMeUser { id: string; name: string | null }

/** Reads a /users/me body. GroupMe ids can exceed 2^53, so ids are kept as text. */
export function parseGroupMeUser(body: string): GroupMeUser | null {
  const lossless = body.replace(/("(?:id|user_id)"\s*:\s*)(-?\d{15,})(?=\s*[,}])/g, '$1"$2"');
  let json: unknown;
  try {
    json = JSON.parse(lossless);
  } catch {
    return null;
  }
  const root = (json && typeof json === "object" && "response" in json ? (json as { response: unknown }).response : json) as Record<string, unknown> | null;
  if (!root || typeof root !== "object") return null;
  const raw = root.user_id ?? root.id;
  const id = typeof raw === "string" || typeof raw === "number" ? String(raw).trim() : "";
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const name = typeof root.name === "string" && root.name.trim() ? root.name.trim().slice(0, 120) : null;
  return { id, name };
}

/** Exchanges the GroupMe token for the user's id. The token goes in a header, never a URL. */
export async function fetchGroupMeUser(accessToken: string, fetchImpl: typeof fetch = fetch): Promise<GroupMeUser | null> {
  try {
    const response = await fetchImpl(GROUPME_ME_URL, { headers: { "X-Access-Token": accessToken, Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return null;
    return parseGroupMeUser(await response.text());
  } catch {
    return null;
  }
}

/** Result codes shown on the settings page after the callback. */
export type LinkOutcome = "pending" | "cancelled" | "expired" | "failed" | "not-in-group" | "taken" | "already-linked" | "unavailable";

export function outcomeForError(error: { code?: string; message?: string }): LinkOutcome {
  if (error.code === "23503") return "not-in-group";
  if (error.code === "23505") return error.message?.includes("Your account is already linked") ? "already-linked" : "taken";
  return "failed";
}
