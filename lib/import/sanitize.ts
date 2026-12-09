import { groupmePhoto } from "@/lib/groupme-photo";
import type { RawGroupMeMessage, SanitizedEvent, SanitizedMessage } from "@/lib/import/types";

const ALLOWED_EVENTS = new Set(["group.name_change", "group.topic_change", "group.avatar_change", "group.theme_change", "group.like_icon_set", "membership.nickname_changed", "membership.announce.added", "membership.announce.rejoined", "membership.notifications.exited", "membership.notifications.removed"]);

function timestamp(value: unknown): string | null {
  if (typeof value === "number") {
    const date = new Date(value < 10_000_000_000 ? value * 1000 : value);
    return Number.isNaN(date.valueOf()) ? null : date.toISOString();
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? null : date.toISOString();
  }
  return null;
}

function listCount(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  return 0;
}

export function reactionCounts(value: unknown): Record<string, number> {
  if (!value) return {};
  if (!Array.isArray(value) && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).flatMap(([key, count]) => typeof count === "number" && count > 0 ? [[key, count]] : []));
  }
  if (!Array.isArray(value)) return {};
  return value.reduce<Record<string, number>>((counts, raw) => {
    if (!raw || typeof raw !== "object") return counts;
    const item = raw as Record<string, unknown>;
    // A plain GroupMe like has type "emoji" and no emoji code of its own.
    const code = typeof item.code === "string" && item.code ? item.code : typeof item.emoji === "string" && item.emoji ? item.emoji : null;
    const label = (code ?? (item.type === "emoji" ? "Like" : String(item.type ?? "Reaction"))).slice(0, 32);
    const count = Array.isArray(item.user_ids) ? item.user_ids.length : Array.isArray(item.users) ? item.users.length : typeof item.count === "number" ? item.count : 1;
    if (count > 0) counts[label] = (counts[label] ?? 0) + count;
    return counts;
  }, {});
}

/** Attachment kinds worth counting. Anything else (custom emoji, split, postprocessing...) is dropped. */
const ALLOWED_ATTACHMENTS = new Set(["image", "linked_image", "video", "file", "location", "poll", "event"]);
const MAX_ID_LIST = 200;

function idList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  for (const item of value) {
    if ((typeof item === "string" && item) || typeof item === "number") ids.add(String(item));
    if (ids.size >= MAX_ID_LIST) break;
  }
  return Array.from(ids);
}

/** Text is measured here and then thrown away: only the counts leave the browser. */
export function textMetrics(text: unknown): { char_count: number; word_count: number } {
  if (typeof text !== "string") return { char_count: 0, word_count: 0 };
  const trimmed = text.trim();
  return { char_count: Array.from(trimmed).length, word_count: trimmed ? trimmed.split(/\s+/u).length : 0 };
}

/** Attachment kinds, mentioned user ids and the replied-to message id. URLs and other attachment data are dropped. */
export function attachmentMetrics(value: unknown): { attachment_types: string[]; mentioned_user_ids: string[]; reply_to_message_id: string | null } {
  const types = new Set<string>();
  const mentions = new Set<string>();
  let replyTo: string | null = null;
  if (Array.isArray(value)) {
    for (const raw of value) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as Record<string, unknown>;
      const type = typeof item.type === "string" ? item.type : "";
      if (ALLOWED_ATTACHMENTS.has(type)) types.add(type);
      if (type === "mentions") idList(item.user_ids).forEach((id) => mentions.add(id));
      if (type === "reply" && !replyTo) {
        const target = item.reply_id ?? item.base_reply_id;
        if ((typeof target === "string" && target) || typeof target === "number") replyTo = String(target).slice(0, 64);
      }
    }
  }
  return { attachment_types: Array.from(types), mentioned_user_ids: Array.from(mentions).slice(0, MAX_ID_LIST), reply_to_message_id: replyTo };
}

function eventData(event: unknown): Record<string, unknown> | null {
  if (!event || typeof event !== "object" || Array.isArray(event)) return null;
  return event as Record<string, unknown>;
}

/** The member keeps a checked GroupMe profile photo URL; the message itself carries no URLs. */
export function sanitizeRecord(raw: RawGroupMeMessage): { message?: SanitizedMessage; event?: SanitizedEvent; member?: { id: string; name: string; avatar_url: string | null }; warning?: string } {
  const id = raw.id === undefined || raw.id === null ? "" : String(raw.id);
  const userId = raw.user_id === undefined || raw.user_id === null ? "" : String(raw.user_id);
  const occurredAt = timestamp(raw.created_at);
  if (!id || !userId || !occurredAt) return { warning: "Skipped a record missing a valid id, user_id, or created_at." };
  const event = eventData(raw.event);
  if (event && typeof event.type === "string" && ALLOWED_EVENTS.has(event.type)) {
    const data = eventData(event.data) ?? {};
    const actor = eventData(data.user);
    const display = event.type === "group.name_change" ? data.name : event.type === "group.topic_change" ? data.topic : actor?.nickname;
    return { event: { source_event_id: id, event_type: event.type, occurred_at: occurredAt, actor_source_user_id: actor?.id === undefined ? null : String(actor.id), display_value: typeof display === "string" ? display.slice(0, 500) : null } };
  }
  if (userId === "system" || userId === "calendar") return {};
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 120) : "Unknown member";
  return {
    member: { id: userId, name, avatar_url: groupmePhoto(raw.avatar_url) },
    message: {
      source_message_id: id,
      source_user_id: userId,
      occurred_at: occurredAt,
      favorite_count: listCount(raw.favorited_by),
      reaction_counts: reactionCounts(raw.reactions),
      ...textMetrics(raw.text),
      liked_by: idList(raw.favorited_by),
      ...attachmentMetrics(raw.attachments),
    },
  };
}
