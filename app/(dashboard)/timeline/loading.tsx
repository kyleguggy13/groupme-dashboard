import { LoadingPage, Skeleton } from "@/components/skeleton";

export default function TimelineLoading() {
  return (
    <LoadingPage>
      <Skeleton height={290} radius={24} style={{ marginTop: 34 }} />
      <div className="dashboard-grid section">
        <Skeleton height={300} radius={24} />
        <Skeleton height={220} radius={24} />
      </div>
    </LoadingPage>
  );
}
