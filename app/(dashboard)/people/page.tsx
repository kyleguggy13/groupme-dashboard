import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { getDashboardData } from "@/lib/dashboard-data";
import { compactNumber } from "@/lib/format";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";

export const metadata = { title: "People" };

export default async function People({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to } = await searchParams;
  const data = await getDashboardData(viewer, period, from, to, undefined, "rankings");
  return (
    <div className="page-wrap">
      <PageHeader eyebrow={data.activePeriodShortLabel} title="People" description="Every personality behind the numbers." />
      {data.members.length === 0 ? (
        <EmptyState title="Nobody here yet">No one posted in this period.</EmptyState>
      ) : (
        <ul className="people-grid">
          {data.members.map((member) => (
            <li key={member.id}>
              <Link className="person-card card" href={withPeriodSelection(`/people/${member.id}`, { period, from, to })}>
                <Avatar name={member.name} initials={member.initials} color={member.color} size="md" />
                <span className="person-card-text">
                  <strong>{member.name}</strong>
                  <small>#{member.rank} · {compactNumber(member.messages)} messages</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
