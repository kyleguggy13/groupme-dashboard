import { LoadingPage, Skeleton } from "@/components/skeleton";

export default function HomeLoading() {
  return (
    <LoadingPage>
      <div className="hero-grid">
        <Skeleton height={300} radius={30} />
        <Skeleton height={220} radius={24} />
      </div>
      <div className="quick-facts">{[1, 2, 3].map((item) => <Skeleton key={item} height={78} radius={18} />)}</div>
      <Skeleton height={180} radius={24} style={{ marginTop: 34 }} />
    </LoadingPage>
  );
}
