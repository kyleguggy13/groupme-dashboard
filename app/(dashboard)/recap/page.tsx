import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { RecapStory } from "@/components/recap/recap-story";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";
import { getGroupRecap } from "@/lib/recap-data";
import { buildRecapSlides } from "@/lib/recap-slides";

export const metadata = { title: "Recap" };

export default async function RecapPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to } = await searchParams;
  const recap = await getGroupRecap(viewer, period, from, to);

  if (recap.totals.messages === 0) {
    return (
      <div className="page-wrap">
        <PageHeader eyebrow={recap.periodLabel} title={`${recap.periodLabel} Recap`} />
        <EmptyState title="Nothing to recap yet">Nobody posted in this period. Try another year from the period menu.</EmptyState>
      </div>
    );
  }

  const canImport = viewer.role === "owner" || viewer.role === "admin";
  const slides = buildRecapSlides(recap, { groupName: viewer.groupName, canImport });
  return (
    <div className="page-wrap">
      {/* Remount when the period changes so the story starts from the top. */}
      <RecapStory
        key={`${period ?? ""}|${from ?? ""}|${to ?? ""}`}
        slides={slides}
        groupName={viewer.groupName}
        periodLabel={recap.periodLabel}
        adminHref={withPeriodSelection("/admin", { period, from, to }) + "#refresh-data"}
      />
    </div>
  );
}
