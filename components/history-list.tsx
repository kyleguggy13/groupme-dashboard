import { PencilLine } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { friendlyDate } from "@/lib/format";
import type { GroupHistoryEvent } from "@/lib/types";

export function HistoryList({ events, limit }: { events: GroupHistoryEvent[]; limit?: number }) {
  if (events.length === 0) return <EmptyState title="No name changes">The group kept its name and topic through this period.</EmptyState>;
  return (
    <ol className="history-list">
      {events.slice(0, limit).map((event) => (
        <li className="history-item card" key={event.id}>
          <span className="history-icon" aria-hidden="true"><PencilLine size={19} /></span>
          <div>
            <time dateTime={event.date}>{friendlyDate(event.date)}</time>
            <strong>{event.title}</strong>
            {event.actor && <small>Changed by {event.actor}</small>}
          </div>
        </li>
      ))}
    </ol>
  );
}
