import { Suspense } from "react";
import { ActivityChart } from "@/components/activity-chart";
import { ActivityGrid } from "@/components/activity-grid";
import { BarList } from "@/components/bar-list";
import { HistoryList } from "@/components/history-list";
import { MemberFilter } from "@/components/member-filter";
import { NameRanking } from "@/components/name-ranking";
import { PageHeader, SectionHeading } from "@/components/page-header";
import { getActivityGrid, getDashboardData, getNameRanking } from "@/lib/dashboard-data";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";

export const metadata = { title: "Timeline" };

const MEMBER_BAR_COLORS = ["var(--violet)", "var(--coral)", "var(--mint)", "var(--blue)", "var(--yellow)"];

export default async function Timeline({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string; member?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to, member } = await searchParams;
  const data = await getDashboardData(viewer, period, from, to, member, "timeline");
  const filteredName = member ? data.members.find((item) => item.id === member)?.name : undefined;
  const [nameRanking, activityGrid] = await Promise.all([
    getNameRanking(viewer, data.availableYears, period, from, to),
    getActivityGrid(viewer, data.availableYears, period, from, to, member),
  ]);

  return (
    <div className="page-wrap">
      <PageHeader eyebrow="Through the years" title="Timeline" description="Every streak, spike, and questionable group name." />

      <section className="section">
        <SectionHeading
          eyebrow={data.activePeriodShortLabel}
          title="The group pulse"
          action={<Suspense><MemberFilter members={data.members} /></Suspense>}
        />
        <ActivityChart data={data.trend} title={filteredName ? `${filteredName}'s activity` : "Activity rhythm"} />
        <ActivityGrid grid={activityGrid} subject={filteredName ? `${filteredName} posted` : "with messages"} title={filteredName ? `${filteredName}'s days` : "Daily activity"} />
      </section>

      <section className="section dashboard-grid">
        <BarList
          title="Messages by member"
          items={data.members.slice(0, 8).map((item, index) => ({
            label: item.name,
            value: item.messages,
            color: MEMBER_BAR_COLORS[index % MEMBER_BAR_COLORS.length],
            href: withPeriodSelection(`/people/${item.id}`, { period, from, to }),
          }))}
        />
        <BarList title="Reaction mix" items={data.reactions.map((reaction) => ({ label: reaction.name, value: reaction.value, color: reaction.color }))} emptyText="No reactions in this period." />
      </section>

      <section className="section">
        <SectionHeading eyebrow="Group history" title="The name and description archives" />
        <NameRanking items={nameRanking} />
        <HistoryList events={data.history} />
      </section>
    </div>
  );
}
