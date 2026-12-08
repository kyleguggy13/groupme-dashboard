import { LoadingPage, Skeleton } from "@/components/skeleton";

export default function MemberLoading() {
  return (
    <LoadingPage>
      <Skeleton height={250} radius={24} />
      <div className="stats-grid">{[1, 2, 3, 4].map((item) => <Skeleton key={item} height={120} radius={21} />)}</div>
      <Skeleton height={290} radius={24} />
    </LoadingPage>
  );
}
