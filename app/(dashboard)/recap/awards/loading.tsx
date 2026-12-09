import { Skeleton } from "@/components/skeleton";

export default function AwardsLoading() {
  return (
    <div className="page-wrap" aria-busy="true">
      <span className="sr-only" role="status">Loading</span>
      <Skeleton height={54} width="min(100%, 480px)" radius={16} style={{ margin: "0 auto 22px" }} />
      <Skeleton height={40} width="40%" radius={10} style={{ marginBottom: 18 }} />
      <div className="award-list" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} height={112} radius={22} />)}
      </div>
    </div>
  );
}
