import type { ReactNode } from "react";

/** A small in-card placeholder for sections with nothing to show in the selected period. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty-inline card">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
