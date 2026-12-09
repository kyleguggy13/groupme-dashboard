import Link from "next/link";
import { ArrowRight, CalendarCheck2 } from "lucide-react";
import { ActivityChart } from "@/components/activity-chart";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { HistoryList } from "@/components/history-list";
import { PageHeader, SectionHeading } from "@/components/page-header";
import { getDashboardData } from "@/lib/dashboard-data";
import { compactNumber, fullNumber, topPercent } from "@/lib/format";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";

export default async function Home({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to } = await searchParams;
  const data = await getDashboardData(viewer, period, from, to);
  const periodSelection = { period, from, to };
  const self = viewer.sourceMemberId ? data.members.find((member) => member.id === viewer.sourceMemberId) : undefined;
  const selfTopReaction = Object.entries(self?.reactions ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  const canLink = viewer.role === "owner" || viewer.role === "admin";
  const podium = data.members.slice(0, 3);
  const favoritesPerMessage = data.summary.messages > 0 ? (data.summary.favorites / data.summary.messages).toFixed(2) : "—";

  return (
    <div className="page-wrap">
      <PageHeader eyebrow={viewer.groupName} title={`Hey, ${viewer.name.split(" ")[0]}!`} description="Your group's greatest hits, by the numbers." />

      <section className="hero-grid" aria-label="Recap summary">
        <article className="hero">
          <div className="hero-kicker"><span>Private recap</span></div>
          <p className="hero-title">{data.activePeriodShortLabel} in <em>{viewer.groupName}</em></p>
          <div className="hero-primary">
            <strong>{compactNumber(data.summary.messages)}</strong>
            <span>messages sent</span>
          </div>
          <div className="hero-footer">
            <span className="hero-metric"><strong>{compactNumber(data.summary.favorites)}</strong><span>favorites received</span></span>
            <span className="hero-metric"><strong>{fullNumber(data.summary.activeDays)}</strong><span>active days</span></span>
          </div>
        </article>

        {self ? (
          <article className="recap-card card">
            <div className="recap-card-top">
              <Avatar name={self.name} initials={self.initials} color={self.color} src={self.avatarUrl} size="lg" />
              <div><h2>Your recap</h2><p>{fullNumber(self.messages)} messages this period</p></div>
            </div>
            <p className="recap-rank">You&apos;re <span>#{self.rank}</span></p>
            <p className="recap-note">
              Top {topPercent(self.rank, data.members.length)}% of the chat
              {selfTopReaction ? <>. Your most common reaction: {selfTopReaction}.</> : "."}
            </p>
            <Link className="button button-light recap-action" href={withPeriodSelection("/recap/me", periodSelection)}>Play your Recap <ArrowRight size={15} aria-hidden="true" /></Link>
          </article>
        ) : (
          <article className="recap-card card">
            <div className="recap-card-top">
              <Avatar name={viewer.name} src={viewer.avatarUrl} size="lg" color="mint" />
              <div><h2>Your recap</h2><p>{viewer.sourceMemberId ? "No messages from you in this period." : "Your GroupMe account isn't linked yet."}</p></div>
            </div>
            {viewer.sourceMemberId ? (
              <p className="recap-note">Try a different period to see your stats.</p>
            ) : canLink ? (
              <>
                <p className="recap-note">Pick which GroupMe member is you to see your rank and stats here.</p>
                <Link className="button button-light recap-action" href={withPeriodSelection("/admin", periodSelection) + "#group-access"}>Link my GroupMe account <ArrowRight size={15} aria-hidden="true" /></Link>
              </>
            ) : (
              <p className="recap-note">Ask a group admin to link your GroupMe account in Settings to see your rank.</p>
            )}
          </article>
        )}
      </section>

      <section className="quick-facts" aria-label="Quick facts">
        <div className="quick-fact"><strong>{fullNumber(data.summary.members)}</strong><span>people talking</span></div>
        <div className="quick-fact"><strong>{favoritesPerMessage}</strong><span>favs per message</span></div>
        <div className="quick-fact"><strong>{data.summary.topReaction}</strong><span>top reaction</span></div>
      </section>

      <section className="section">
        <SectionHeading
          eyebrow="The podium"
          title="Chat champions"
          description="Who kept the conversation alive."
          action={<Link className="text-link" href={withPeriodSelection("/rankings", periodSelection)}>See all <ArrowRight size={15} aria-hidden="true" /></Link>}
        />
        {podium.length > 0 ? (
          <ol className="podium card">
            {podium.map((member, index) => (
              <li className="podium-person" key={member.id}>
                <Link href={withPeriodSelection(`/people/${member.id}`, periodSelection)}>
                  <Avatar name={member.name} initials={member.initials} color={member.color} src={member.avatarUrl} size={index === 0 ? "lg" : "md"} />
                  <span className="podium-place">#{index + 1}</span>
                  <strong>{member.name}</strong>
                  <small>{compactNumber(member.messages)} messages</small>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState title="No champions yet">Nobody posted in this period.</EmptyState>
        )}
      </section>

      <section className="section">
        <SectionHeading eyebrow="The pulse" title="When it all happened" />
        <ActivityChart data={data.trend} />
      </section>

      <section className="section">
        <SectionHeading
          eyebrow="Group rewind"
          title="The group had eras"
          action={<Link className="text-link" href={withPeriodSelection("/timeline", periodSelection)}>Timeline <ArrowRight size={15} aria-hidden="true" /></Link>}
        />
        <HistoryList events={data.history} limit={3} />
      </section>

      <div className="privacy-note">
        <CalendarCheck2 size={18} aria-hidden="true" />
        <span>
          {data.lastImportedAt ? `Stats last refreshed ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(data.lastImportedAt))}. ` : "No import yet. "}
          Message text is never stored.
        </span>
      </div>
    </div>
  );
}
