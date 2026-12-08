import { LoadingPage, Skeleton } from "@/components/skeleton";

export default function AdminLoading() {
  return (
    <LoadingPage>
      <div className="admin-grid">
        <Skeleton height={360} radius={24} />
        <Skeleton height={260} radius={24} />
      </div>
    </LoadingPage>
  );
}
