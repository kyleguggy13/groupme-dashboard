import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { MemberFilter } from "@/components/member-filter";
import { PageHeader } from "@/components/page-header";
import { RecapStory } from "@/components/recap/recap-story";
import { RecapSwitch } from "@/components/recap/recap-switch";
import { getSourceMembers } from "@/lib/admin-data";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";
import { getGroupRecap, getMemberRecap } from "@/lib/recap-data";
import { buildMemberRecapSlides } from "@/lib/recap-slides";

export const metadata = { title: "Your Recap" };

/**
 * The signed-in member's own Recap, built from the GroupMe member linked to their account.
 * Owners and admins can also preview anyone's with ?member=; the database refuses that for
 * everyone else, and this page ignores ?member= for them.
 */
export default async function MyRecapPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string; member?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to, member } = await searchParams;
  const selection = { period, from, to };
  const canPreview = viewer.role === "owner" || viewer.role === "admin";
  const memberId = (canPreview && member) || viewer.sourceMemberId || null;
  const previewing = Boolean(memberId && memberId !== viewer.sourceMemberId);

  let pickable: Array<{ id: string; name: string }> = [];
  if (canPreview) {
    const sources = await getSourceMembers(viewer);
    const excluded = new Set(sources.excluded);
    pickable = sources.members.filter((row) => !excluded.has(row.id) && row.id !== viewer.sourceMemberId);
  }
  const switcher = (
    <RecapSwitch active="you" selection={selection}>
      {canPreview && pickable.length > 0 && (
        <Suspense><MemberFilter members={pickable} label="Viewing" allLabel={viewer.sourceMemberId ? "Me" : "Pick someone"} /></Suspense>
      )}
    </RecapSwitch>
  );

  if (!memberId) {
    return (
      <div className="page-wrap">
        {switcher}
        <PageHeader eyebrow={viewer.groupName} title="Your Recap" />
        <EmptyState title="Your GroupMe account isn't linked yet">
          {canPreview
            ? "Pick which GroupMe member is you in Settings to get your own Recap. You can also preview anyone's Recap with the picker above."
            : "Ask the group owner to link your GroupMe account. Your own Recap shows up here once they do."}
        </EmptyState>
        {canPreview && (
          <Link className="button button-light" href={withPeriodSelection("/admin", selection) + "#group-access"}>Link my GroupMe account <ArrowRight size={15} aria-hidden="true" /></Link>
        )}
      </div>
    );
  }

  const [recap, group] = await Promise.all([
    getMemberRecap(viewer, memberId, period, from, to),
    // Only used to find awards; the personal story still works without it.
    getGroupRecap(viewer, period, from, to).catch(() => null),
  ]);

  if (!recap) {
    return (
      <div className="page-wrap">
        {switcher}
        <PageHeader eyebrow={viewer.groupName} title="Your Recap" />
        <EmptyState title="No Recap for this member">That GroupMe member isn&apos;t in the current snapshot. Pick someone else.</EmptyState>
      </div>
    );
  }

  const who = previewing ? recap.member.name : "you";
  const title = previewing ? `${recap.member.name}'s ${recap.periodLabel} Recap` : `Your ${recap.periodLabel} Recap`;

  if (recap.totals.messages === 0) {
    return (
      <div className="page-wrap">
        {switcher}
        <PageHeader eyebrow={viewer.groupName} title={title} />
        <EmptyState title="Nothing to recap yet">{previewing ? `${who} didn't` : "You didn't"} post in this period. Try another year from the period menu.</EmptyState>
      </div>
    );
  }

  const canImport = viewer.role === "owner" || viewer.role === "admin";
  const slides = buildMemberRecapSlides(recap, { groupName: viewer.groupName, canImport, group });
  return (
    <div className="page-wrap">
      {/* Remount when the period or member changes so the story starts from the top. */}
      <RecapStory
        key={`${period ?? ""}|${from ?? ""}|${to ?? ""}|${memberId}`}
        slides={slides}
        groupName={viewer.groupName}
        periodLabel={recap.periodLabel}
        title={title}
        adminHref={withPeriodSelection("/admin", selection) + "#refresh-data"}
        header={(
          <>
            {switcher}
            {previewing && <p className="recap-preview-note">You&apos;re previewing {recap.member.name}&apos;s Recap. It speaks to them as &ldquo;you&rdquo;.</p>}
          </>
        )}
      />
    </div>
  );
}
