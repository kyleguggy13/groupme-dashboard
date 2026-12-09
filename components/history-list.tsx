import { History, PencilLine, ScrollText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { friendlyDate } from "@/lib/format";
import type { GroupHistoryEvent } from "@/lib/types";

type HistoryKind = "name" | "description" | "other";

const KINDS: Record<HistoryKind, { label: string; icon: LucideIcon; byline: string; emptyTitle: string }> = {
  name: { label: "Renamed the group", icon: PencilLine, byline: "Renamed by", emptyTitle: "Name removed" },
  description: { label: "Changed the description", icon: ScrollText, byline: "Description changed by", emptyTitle: "Description cleared" },
  other: { label: "Group update", icon: History, byline: "Changed by", emptyTitle: "Group updated" },
};

/** Maps a GroupMe event type to the kind of change it records. */
export function historyKind(type: string): HistoryKind {
  if (type === "group.name_change") return "name";
  if (type === "group.topic_change") return "description";
  return "other";
}

export function HistoryList({ events, limit }: { events: GroupHistoryEvent[]; limit?: number }) {
  if (events.length === 0) return <EmptyState title="No name or description changes">The group kept its name and description through this period.</EmptyState>;
  return (
    <ol className="history-list">
      {events.slice(0, limit).map((event) => {
        const kind = historyKind(event.type);
        const { label, icon: Icon, byline, emptyTitle } = KINDS[kind];
        const value = event.title.trim();
        return (
          <li className={`history-item card history-item-${kind}`} key={event.id}>
            <span className="history-icon" aria-hidden="true"><Icon size={19} /></span>
            <div>
              <span className="history-meta">
                <span className="history-kind">{label}</span>
                <time dateTime={event.date}>{friendlyDate(event.date)}</time>
              </span>
              {value ? <strong className="history-value">{value}</strong> : <strong className="history-value history-value-empty">{emptyTitle}</strong>}
              {event.actor && <small>{byline} {event.actor}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
