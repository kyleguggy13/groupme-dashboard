import { ListSkeleton, LoadingPage, Skeleton } from "@/components/skeleton";

export default function RankingsLoading() {
  return (
    <LoadingPage>
      <Skeleton height={54} radius={16} style={{ marginBottom: 15 }} />
      <ListSkeleton rows={6} height={78} />
    </LoadingPage>
  );
}
