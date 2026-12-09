import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Heart, MessageCircle, Sparkles, Trophy } from "lucide-react";
import { ActivityChart } from "@/components/activity-chart";
import { ActivityGrid } from "@/components/activity-grid";
import { Avatar } from "@/components/avatar";
import { BarList } from "@/components/bar-list";
import { SectionHeading } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { getActivityGrid, getDashboardData, REACTION_COLORS } from "@/lib/dashboard-data";
import { compactNumber, formatRate, topPercent } from "@/lib/format";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";

export default async function MemberPage({ params, searchParams }: { params: Promise<{ memberId: string }>; searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { memberId } = await params;
  const { period, from, to } = await searchParams;
  const data = await getDashboardData(viewer, period, from, to, memberId, "member");
  const member = data.members.find((item) => item.id === memberId);
  if (!member) notFound();
  const isSelf = member.id === viewer.sourceMemberId;
  const activityGrid = await getActivityGrid(viewer, data.availableYears, period, from, to, member.id);
  const reactions = Object.entries(member.reactions)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, value], index) => ({ label, value, color: REACTION_COLORS[index % REACTION_COLORS.length] }));

  return (
    <div className="page-wrap">
      <div className="profile-nav">
        <Link className="back-link" href={withPeriodSelection("/rankings", { period, from, to })}><ChevronLeft size={17} aria-hidden="true" />Rankings</Link>
        <Link
          className="button button-primary profile-recap-button"
          href={withPeriodSelection(isSelf ? "/recap/me" : `/recap/me?member=${encodeURIComponent(member.id)}`, { period, from, to })}
          aria-label={isSelf ? "Play your Recap" : `Play ${member.name}'s Recap`}
        >
          <Sparkles size={15} aria-hidden="true" />{isSelf ? "Your Recap" : "Recap"}
        </Link>
      </div>
      <article className="profile-hero card">
        <Avatar name={member.name} initials={member.initials} color={member.color} src={member.avatarUrl} size="xl" />
        <h1>{member.name}</h1>
        <p>{data.activePeriodShortLabel} in {viewer.groupName}</p>
        <span className="profile-badge">Top {topPercent(member.rank, data.members.length)}% chatter</span>
      </article>
      <section className="stats-grid" aria-label={`${member.name}'s stats`}>
        <StatCard label="Message rank" value={`#${member.rank}`} icon={Trophy} tone="yellow" />
        <StatCard label="Messages" value={compactNumber(member.messages)} icon={MessageCircle} />
        <StatCard label="Favorites received" value={compactNumber(member.favorites)} icon={Heart} tone="coral" />
        <StatCard label="Favs / message" value={formatRate(member.favoriteRate)} icon={Sparkles} tone="mint" />
      </section>
      <section className="section">
        <SectionHeading eyebrow="Their rhythm" title="Activity over time" />
        <div className="dashboard-grid">
          <ActivityChart data={data.trend} showFavorites={false} />
          <BarList title="Reactions received" items={reactions} emptyText="No reactions in this period." />
        </div>
        <ActivityGrid grid={activityGrid} subject={isSelf ? "you posted" : `${member.name} posted`} />
      </section>
    </div>
  );
}
