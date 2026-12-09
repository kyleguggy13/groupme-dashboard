import Link from "next/link";
import { Trophy } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { RankingBoard } from "@/components/ranking-board";
import { getDashboardData } from "@/lib/dashboard-data";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";

export const metadata = { title: "Rankings" };

export default async function Rankings({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to } = await searchParams;
  const data = await getDashboardData(viewer, period, from, to, undefined, "rankings");
  return (
    <div className="page-wrap">
      <PageHeader
        eyebrow={data.activePeriodShortLabel}
        title="Rankings"
        description="Receipts for who carried the chat."
        action={<Link className="button button-light" href={withPeriodSelection("/rankings/awards", { period, from, to })}><Trophy size={15} aria-hidden="true" />Awards</Link>}
      />
      <RankingBoard members={data.members} selfId={viewer.sourceMemberId ?? undefined} periodSelection={{ period, from, to }} />
    </div>
  );
}
