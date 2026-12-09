import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Eye, UsersRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BarList } from "@/components/bar-list";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { getSourceMembers } from "@/lib/admin-data";
import { getViewer } from "@/lib/auth";
import { fullNumber } from "@/lib/format";
import { getVisitReport, pageLabel, VISIT_WINDOWS, visitTime, visitWindow } from "@/lib/visit-data";

export const metadata = { title: "Visit log" };

/** Owner only: who has opened DataBoard lately and which pages they use. */
export default async function VisitsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const viewer = await getViewer();
  if (viewer.role !== "owner") notFound();
  const days = visitWindow((await searchParams).days);
  const [report, sources] = await Promise.all([getVisitReport(viewer, days), getSourceMembers(viewer)]);
  if (!report) notFound();
  const names = new Map(sources.members.map((member) => [member.id, member.name]));
  const label = (path: string) => pageLabel(path, names);
  const visits = (count: number) => `${fullNumber(count)} visit${count === 1 ? "" : "s"}`;
  const people = (count: number) => (count === 1 ? "1 person" : `${fullNumber(count)} people`);

  return (
    <div className="page-wrap">
      <Link className="back-link" href="/admin"><ChevronLeft size={17} aria-hidden="true" />Settings</Link>
      <PageHeader
        eyebrow="Only you can see this"
        title="Visit log"
        description="Each page a signed-in member opens, with who and when. Times are in the group's time zone."
        action={
          <nav className="segmented" aria-label="Time window">
            {VISIT_WINDOWS.map((span) => (
              <Link key={span} href={`/admin/visits?days=${span}`} className={span === days ? "segment-button active" : "segment-button"} aria-current={span === days ? "page" : undefined}>
                {span} days
              </Link>
            ))}
          </nav>
        }
      />

      <section className="stats-grid" aria-label={`Last ${days} days`}>
        <StatCard label="Page visits" value={fullNumber(report.totalVisits)} note={`Last ${days} days`} icon={Eye} tone="violet" />
        <StatCard label="People who visited" value={`${report.activePeople} of ${report.memberCount}`} note={`Last ${days} days`} icon={UsersRound} tone="mint" />
      </section>

      <div className="visit-grid">
        <section className="settings-card card" aria-labelledby="visit-people">
          <h2 id="visit-people">People</h2>
          <p>Everyone with access, most recent visitor first, with the pages they opened most in the last {days} days.</p>
          <ul className="settings-list">
            {report.people.map((person) => (
              <li className="settings-list-row visit-person" key={person.userId}>
                <Avatar name={person.name} size="sm" color={person.userId === viewer.id ? "mint" : "violet"} />
                <span>
                  <strong>{person.name}{person.userId === viewer.id && <span className="self-pill">You</span>}</strong>
                  <small>{person.lastVisit ? `Last on ${visitTime(person.lastVisit, viewer.groupTimezone)}` : "Hasn't visited since the log started"}</small>
                  {person.topPages.length > 0 && <small>{person.topPages.map((page) => `${label(page.path)} (${page.visits})`).join(", ")}</small>}
                </span>
                <span className="visit-count">{visits(person.visits)}</span>
              </li>
            ))}
          </ul>
        </section>

        <BarList
          title={`Most opened pages, last ${days} days`}
          items={report.pages.map((page) => ({ label: `${label(page.path)} · ${people(page.people)}`, value: page.visits }))}
          emptyText="No visits logged yet. They'll show here as members open DataBoard."
        />

        <section className="settings-card card" aria-labelledby="visit-recent">
          <h2 id="visit-recent">Latest visits</h2>
          <p>The 50 most recent page visits.</p>
          {report.recent.length === 0 ? (
            <p className="visit-empty">No visits logged yet.</p>
          ) : (
            <ol className="visit-recent">
              {report.recent.map((visit, index) => (
                <li key={`${visit.visitedAt}-${index}`}>
                  <span><strong>{visit.name}</strong> opened {label(visit.path)}</span>
                  <time dateTime={visit.visitedAt}>{visitTime(visit.visitedAt, viewer.groupTimezone)}</time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
