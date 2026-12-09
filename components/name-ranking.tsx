import { EmptyState } from "@/components/empty-state";
import { fullNumber } from "@/lib/format";
import type { NameRankingItem } from "@/lib/name-ranking";

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function daysLabel(days: number): string {
  return `${fullNumber(days)} ${days === 1 ? "day" : "days"}`;
}

function NameRow({ item, rank, max }: { item: NameRankingItem; rank: number; max: number }) {
  const since = shortDate.format(new Date(`${item.lastSet}T00:00:00Z`));
  return (
    <li className={`name-ranking-row${item.current ? " name-ranking-current" : ""}`}>
      <span className="name-ranking-rank">{rank}</span>
      <div className="name-ranking-body">
        <span className="name-ranking-top">
          <strong className="name-ranking-name">{item.name}</strong>
          <span className="name-ranking-days">{daysLabel(item.days)}</span>
        </span>
        <span className="name-ranking-track" aria-hidden="true">
          <span style={{ width: `${Math.max((item.days / max) * 100, 2)}%` }} />
        </span>
        <small>
          {item.current ? `Current name, set ${since}` : `Set ${since}`}
          {item.stints > 1 && ` · used ${item.stints} times`}
        </small>
      </div>
    </li>
  );
}

/**
 * Group names ranked by how many days each one stood. Shows the top names,
 * with the rest behind a "Show all" toggle that needs no client JavaScript.
 */
export function NameRanking({ items, limit = 10 }: { items: NameRankingItem[]; limit?: number }) {
  if (items.length === 0) return <EmptyState title="No group names to rank">The group wasn&apos;t renamed in this period.</EmptyState>;
  const max = Math.max(...items.map((item) => item.days), 1);
  const top = items.slice(0, limit);
  const rest = items.slice(limit);
  return (
    <div className="name-ranking card">
      <h3 className="name-ranking-title">Longest-running names</h3>
      <p className="name-ranking-note">Days each name stood. A name changed the same day it was set counts as 1 day.</p>
      <ol className="name-ranking-list">
        {top.map((item, index) => <NameRow key={item.name} item={item} rank={index + 1} max={max} />)}
      </ol>
      {rest.length > 0 && (
        <details className="name-ranking-more">
          <summary>Show all {fullNumber(items.length)} names</summary>
          <ol className="name-ranking-list" start={limit + 1}>
            {rest.map((item, index) => <NameRow key={item.name} item={item} rank={limit + index + 1} max={max} />)}
          </ol>
        </details>
      )}
    </div>
  );
}
