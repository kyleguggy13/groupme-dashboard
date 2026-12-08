import { LoadingPage, Skeleton } from "@/components/skeleton";

export default function PeopleLoading() {
  return (
    <LoadingPage>
      <div className="people-grid">{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} height={76} radius={20} />)}</div>
    </LoadingPage>
  );
}
