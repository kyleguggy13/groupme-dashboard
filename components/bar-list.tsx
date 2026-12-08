import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { fullNumber } from "@/lib/format";

export interface BarListItem {
  label: string;
  value: number;
  /** Any CSS color, ideally a token such as var(--violet). */
  color?: string;
  href?: string;
}

/**
 * A ranked list of labels with values and proportional bars. Readable without
 * tapping, works on narrow screens, and needs no client JavaScript.
 */
export function BarList({ title, items, format = fullNumber, emptyText = "Nothing to show for this period yet." }: { title: string; items: BarListItem[]; format?: (value: number) => string; emptyText?: string }) {
  if (items.length === 0) return <EmptyState title={title}>{emptyText}</EmptyState>;
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <div className="bar-list card">
      <h3 className="bar-list-title">{title}</h3>
      <ol>
        {items.map((item) => {
          const content = (
            <>
              <span className="bar-list-label">{item.label}</span>
              <span className="bar-list-value">{format(item.value)}</span>
              <span className="bar-list-track" aria-hidden="true">
                <span style={{ width: `${Math.max((item.value / max) * 100, 2)}%`, background: item.color ?? "var(--violet)" }} />
              </span>
            </>
          );
          return <li key={item.label}>{item.href ? <Link className="bar-list-row" href={item.href}>{content}</Link> : <div className="bar-list-row">{content}</div>}</li>;
        })}
      </ol>
    </div>
  );
}
