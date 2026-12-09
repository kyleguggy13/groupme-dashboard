export type MemberRole = "owner" | "admin" | "member";

export type PeriodKey = "latest" | "all" | string;

export interface Viewer {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: MemberRole;
  sourceMemberId?: string | null;
  groupId: string;
  groupName: string;
  groupTimezone: string;
}

export interface MemberStat {
  id: string;
  name: string;
  initials: string;
  color: string;
  /** GroupMe profile photo, or null for initials. */
  avatarUrl?: string | null;
  messages: number;
  favorites: number;
  favoriteRate: number | null;
  rank: number;
  change?: number;
  reactions: Record<string, number>;
}

export interface TrendPoint {
  label: string;
  messages: number;
  favorites: number;
  [memberId: string]: string | number;
}

export interface GroupHistoryEvent {
  id: string;
  date: string;
  type: string;
  title: string;
  actor?: string;
}

export interface DashboardData {
  availableYears: number[];
  activePeriodLabel: string;
  /** Compact period label, e.g. "2026", "All time" or a formatted custom range. */
  activePeriodShortLabel: string;
  summary: {
    messages: number;
    favorites: number;
    members: number;
    activeDays: number;
    topReaction: string;
  };
  members: MemberStat[];
  trend: TrendPoint[];
  history: GroupHistoryEvent[];
  reactions: Array<{ name: string; value: number; color: string }>;
  /** Null when nothing has been imported yet. */
  lastImportedAt: string | null;
}

export interface RecapSummaryDto {
  message_count: number;
  favorite_count: number;
  member_count: number;
  active_days: number;
  top_reaction: string | null;
  last_imported_at: string | null;
}

export interface RankingDto {
  member_id: string;
  display_name: string;
  message_count: number;
  favorite_count: number;
  favorite_rate: number | null;
  reaction_counts: Record<string, number>;
}

/** A member as the Recap shows them. */
export interface RecapMember {
  id: string;
  name: string;
  initials: string;
  color: string;
  /** GroupMe profile photo, or null for initials. */
  avatarUrl?: string | null;
}

export interface GroupRecap {
  /** "2026", "All time" or a formatted custom range. */
  periodLabel: string;
  periodKind: "year" | "all" | "custom";
  /** The calendar year when the window is exactly one year, else null. */
  year: number | null;
  /** 1 for imports made before message length, likers, mentions and replies were kept. */
  metricsVersion: number;
  /**
   * likes counts everyone in favorited_by. plainLikes counts only plain likes, and
   * reactions counts only emoji reactions, so plainLikes + reactions is the same total.
   */
  totals: { messages: number; likes: number; plainLikes: number; reactions: number; activeDays: number; members: number; words: number; photos: number; videos: number };
  /** The year before, for year-over-year growth. Null when not a calendar year or no data. */
  previousTotals: { messages: number; likes: number } | null;
  /** First day of each month ("YYYY-MM-01") with messages, oldest first. */
  byMonth: Array<{ month: string; messages: number }>;
  /** Monday first. */
  byWeekday: number[];
  /** Local hour 0–23. */
  byHour: number[];
  busiestDay: { date: string; messages: number } | null;
  longestStreak: { days: number; start: string; end: string } | null;
  topMessages: Array<{ member: RecapMember; date: string; likes: number; words: number; attachmentTypes: string[] }>;
  /** Emoji reactions only, most used first. */
  topReactions: Array<{ label: string; count: number }>;
  topPosters: Array<{ member: RecapMember; messages: number; likes: number }>;
  mostLoved: { member: RecapMember; messages: number; likes: number; rate: number } | null;
  nightOwl: { member: RecapMember; messages: number; share: number } | null;
  earlyBird: { member: RecapMember; messages: number; share: number } | null;
  biggestFan: { fan: RecapMember; idol: RecapMember; likes: number } | null;
  bestDuo: { a: RecapMember; b: RecapMember; likes: number } | null;
  photographer: { member: RecapMember; count: number } | null;
  wordsmith: { member: RecapMember; avgWords: number } | null;
  mostMentioned: { member: RecapMember; count: number } | null;
  mostRepliedTo: { member: RecapMember; count: number } | null;
  /** Group name changes in the window, oldest first. */
  eras: Array<{ date: string; name: string; actor: string | null }>;
}

/** One member's own Recap. Counts cover only their messages unless named otherwise. */
export interface MemberRecap {
  periodLabel: string;
  periodKind: GroupRecap["periodKind"];
  year: number | null;
  metricsVersion: number;
  member: RecapMember;
  /**
   * likes counts everyone in favorited_by on their messages; plainLikes and reactions split
   * that the same way as the group Recap. likesGiven counts their own taps on other people's
   * messages, in favorited_by. night is before 5 AM, early is 5 to 8 AM.
   */
  totals: {
    messages: number; likes: number; plainLikes: number; reactions: number; activeDays: number;
    words: number; photos: number; videos: number; night: number; early: number;
    likesGiven: number; mentions: number; replies: number;
  };
  groupTotals: { messages: number; members: number; words: number };
  /** Their place among members who posted in the period (1 is first; ties share a place). */
  rank: { messages: number; likes: number; of: number } | null;
  previousTotals: { messages: number; likes: number } | null;
  byMonth: Array<{ month: string; messages: number }>;
  byWeekday: number[];
  byHour: number[];
  busiestDay: { date: string; messages: number } | null;
  longestStreak: { days: number; start: string; end: string } | null;
  topMessages: Array<{ member: RecapMember; date: string; likes: number; words: number; attachmentTypes: string[] }>;
  /** Emoji reactions on their messages, most used first. */
  topReactions: Array<{ label: string; count: number }>;
  /** The member who liked their messages most. */
  biggestFan: { member: RecapMember; count: number } | null;
  /** The member whose messages they liked most. */
  favoriteMember: { member: RecapMember; count: number } | null;
  /** The member they replied to most. */
  replyPartner: { member: RecapMember; count: number } | null;
}
