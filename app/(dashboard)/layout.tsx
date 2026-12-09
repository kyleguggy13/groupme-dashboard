import { AppShell } from "@/components/app-shell";
import { VisitLogger } from "@/components/visit-logger";
import { getViewer } from "@/lib/auth";
import { getAvailableYears } from "@/lib/dashboard-data";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // getViewer is cached per request, so the page reuses this lookup. The layout's years
  // query runs alongside the page's get_dashboard call, and the layout is not re-rendered
  // on tab or period navigation.
  const viewer = await getViewer();
  const years = await getAvailableYears(viewer);
  return (
    <>
      <AppShell viewer={viewer} years={years}>{children}</AppShell>
      <VisitLogger />
    </>
  );
}
