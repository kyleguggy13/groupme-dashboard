export interface RawGroupMeMessage {
  id?: string | number;
  user_id?: string | number;
  sender_id?: string | number;
  name?: string;
  created_at?: string | number;
  favorited_by?: unknown;
  reactions?: unknown;
  /** Read only to measure length in the browser; never uploaded. */
  text?: unknown;
  attachments?: unknown;
  event?: unknown;
  [key: string]: unknown;
}

export interface SanitizedMessage {
  source_message_id: string;
  source_user_id: string;
  occurred_at: string;
  favorite_count: number;
  reaction_counts: Record<string, number>;
  /** Length of the message text in characters. The text itself is discarded. */
  char_count: number;
  word_count: number;
  /** Allowlisted attachment kinds only, e.g. "image" or "video". No URLs. */
  attachment_types: string[];
  /** GroupMe user ids of the members who liked the message. */
  liked_by: string[];
  mentioned_user_ids: string[];
  reply_to_message_id: string | null;
}

export interface SanitizedEvent {
  source_event_id: string;
  event_type: string;
  occurred_at: string;
  actor_source_user_id: string | null;
  display_value: string | null;
}

export interface DetectedMember {
  source_user_id: string;
  display_name: string;
  message_count: number;
  /** GroupMe profile photo (https://i.groupme.com only), or null. */
  avatar_url: string | null;
}

export interface ImportPreview {
  rowCount: number;
  messageCount: number;
  eventCount: number;
  skippedCount: number;
  minDate: string | null;
  maxDate: string | null;
  members: DetectedMember[];
  warnings: string[];
}

export type ImportWorkerResponse =
  | { type: "progress"; progress: number; rows: number }
  | { type: "message-batch"; messages: SanitizedMessage[]; events: SanitizedEvent[] }
  | { type: "complete"; preview: ImportPreview }
  | { type: "error"; error: string };
