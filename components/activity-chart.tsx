"use client";

import dynamic from "next/dynamic";
import { EmptyState } from "@/components/empty-state";
import { compactNumber } from "@/lib/format";
import type { TrendPoint } from "@/lib/types";

// recharts is the heaviest client dependency, so it loads after the page renders.
const ActivityChartImpl = dynamic(() => import("@/components/activity-chart-impl"), {
  ssr: false,
  loading: () => <div className="skeleton chart-skeleton" aria-hidden="true" />,
});

export function ActivityChart({ data, showFavorites = true, title = "Activity rhythm" }: { data: TrendPoint[]; showFavorites?: boolean; title?: string }) {
  if (data.length === 0) return <EmptyState title={title}>No messages in this period.</EmptyState>;
  const totalMessages = data.reduce((sum, point) => sum + point.messages, 0);
  const peak = data.reduce((best, point) => (point.messages > best.messages ? point : best), data[0]);
  return (
    <figure className="chart-card card">
      <div className="chart-toolbar">
        <strong>{title}</strong>
        <div className="legend" aria-hidden="true">
          <span><i style={{ background: "var(--violet)" }} />Messages</span>
          {showFavorites && <span><i style={{ background: "var(--coral)" }} />Favorites</span>}
        </div>
      </div>
      <ActivityChartImpl data={data} showFavorites={showFavorites} />
      <figcaption className="sr-only">
        {compactNumber(totalMessages)} messages across {data.length} months. The busiest month was {peak.label} with {compactNumber(peak.messages)} messages.
      </figcaption>
    </figure>
  );
}
