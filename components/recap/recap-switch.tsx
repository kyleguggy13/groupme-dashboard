import Link from "next/link";
import type { ReactNode } from "react";
import { withPeriodSelection, type PeriodSelection } from "@/lib/period-link";

/** Moves between the group's Recap, the viewer's own and the awards list, keeping the chosen period. */
export function RecapSwitch({ active, selection, children }: { active: "group" | "you" | "awards"; selection: PeriodSelection; children?: ReactNode }) {
  const tabs = [
    { key: "group", label: "Group", href: withPeriodSelection("/recap", selection) },
    { key: "you", label: "You", href: withPeriodSelection("/recap/me", selection) },
    { key: "awards", label: "Awards", href: withPeriodSelection("/recap/awards", selection) },
  ] as const;
  return (
    <div className="recap-switch">
      <nav className="segmented" aria-label="Recap views">
        {tabs.map((tab) => (
          <Link key={tab.key} href={tab.href} className={tab.key === active ? "segment-button active" : "segment-button"} aria-current={tab.key === active ? "page" : undefined}>
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
