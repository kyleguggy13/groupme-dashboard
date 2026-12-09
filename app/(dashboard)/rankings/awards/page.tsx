import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { awardHolders } from "@/lib/awards";
import { getViewer } from "@/lib/auth";
import { withPeriodSelection } from "@/lib/period-link";
import { getGroupRecap } from "@/lib/recap-data";

export const metadata = { title: "Awards" };

/** Every award Recap hands out, what earns it, and who holds it in the chosen period. */
export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const viewer = await getViewer();
  const { period, from, to } = await searchParams;
  const selection = { period, from, to };
  const recap = await getGroupRecap(viewer, period, from, to);
  const rows = awardHolders(recap);
  const won = rows.filter((row) => row.members.length > 0).length;

  return (
    <div className="page-wrap">
      <Link className="back-link" href={withPeriodSelection("/rankings", selection)}><ChevronLeft size={17} aria-hidden="true" />Rankings</Link>
      <PageHeader
        eyebrow={recap.periodLabel}
        title="Awards"
        description={`Recap hands out ${rows.length} awards. ${won === 0 ? "Nobody has earned one in this period yet." : `Here's who holds each one in ${recap.periodLabel}.`}`}
      />
      <ol className="award-list">
        {rows.map(({ award, members, detail }) => {
          const mine = members.some((member) => member.id === viewer.sourceMemberId);
          return (
            <li key={award.id} className={mine ? "award-row card is-self" : "award-row card"}>
              <span className="award-icon" aria-hidden="true">{award.icon}</span>
              <div className="award-body">
                <h2>{award.label}{mine && <span className="self-pill">You</span>}</h2>
                <p>{award.description}</p>
                {members.length > 0 ? (
                  <div className="award-holder">
                    <span className="award-avatars">
                      {members.map((member) => <Avatar key={member.id} name={member.name} initials={member.initials} color={member.color} src={member.avatarUrl} size="sm" />)}
                    </span>
                    <span className="award-holder-text">
                      {members.map((member, index) => (
                        <span key={member.id}>
                          {index > 0 && " & "}
                          <Link href={withPeriodSelection(`/people/${member.id}`, selection)}>{member.name}</Link>
                        </span>
                      ))}
                      {detail && <small>{detail}</small>}
                    </span>
                  </div>
                ) : (
                  <p className="award-empty">Nobody earned it in {recap.periodLabel}.</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
