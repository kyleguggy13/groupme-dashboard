import { Skeleton } from "@/components/skeleton";

export default function VisitsLoading() {
  return (
    <div className="page-wrap" aria-busy="true">
      <span className="sr-only" role="status">Loading</span>
      <Skeleton height={20} width="90px" radius={8} style={{ marginBottom: 20 }} />
      <Skeleton height={40} width="40%" radius={10} style={{ marginBottom: 18 }} />
      <div className="stats-grid" aria-hidden="true">{[1, 2].map((item) => <Skeleton key={item} height={120} radius={21} />)}</div>
      <div className="visit-grid" aria-hidden="true">
        <Skeleton height={320} radius={24} />
        <Skeleton height={260} radius={24} />
      </div>
    </div>
  );
}
