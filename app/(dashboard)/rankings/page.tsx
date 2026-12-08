import { PageHeader } from "@/components/page-header";
import { RankingBoard } from "@/components/ranking-board";
import { getDashboardData } from "@/lib/dashboard-data";
import { getViewer } from "@/lib/auth";

export const metadata = { title: "Rankings" };

export default async function Rankings({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to } = await searchParams;
  const data = await getDashboardData(viewer, period, from, to, undefined, "rankings");
  return (
    <div className="page-wrap">
      <PageHeader eyebrow={data.activePeriodShortLabel} title="Rankings" description="Receipts for who carried the chat." />
      <RankingBoard members={data.members} selfId={viewer.sourceMemberId ?? undefined} periodSelection={{ period, from, to }} />
    </div>
  );
}
