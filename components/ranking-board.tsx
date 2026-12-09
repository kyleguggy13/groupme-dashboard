"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { formatRate, fullNumber } from "@/lib/format";
import { withPeriodSelection, type PeriodSelection } from "@/lib/period-link";
import type { MemberStat } from "@/lib/types";

type Metric = "messages" | "favorites" | "rate" | "reactions";
const metrics: Array<{ id: Metric; label: string; unit: string }> = [
  { id: "messages", label: "Messages", unit: "messages" },
  { id: "favorites", label: "Favorites", unit: "favorites" },
  { id: "rate", label: "Favs / msg", unit: "favs per message" },
  { id: "reactions", label: "Reactions", unit: "reactions" },
];

const totalReactions = (member: MemberStat) => Object.values(member.reactions).reduce((sum, count) => sum + Number(count), 0);

function metricValue(member: MemberStat, metric: Metric): number {
  if (metric === "rate") return member.favoriteRate ?? 0;
  if (metric === "reactions") return totalReactions(member);
  return member[metric];
}

export function RankingBoard({ members, selfId, periodSelection }: { members: MemberStat[]; selfId?: string; periodSelection: PeriodSelection }) {
  const [metric, setMetric] = useState<Metric>("messages");
  const sorted = useMemo(() => [...members].sort((a, b) => metricValue(b, metric) - metricValue(a, metric)), [members, metric]);
  const max = Math.max(...sorted.map((member) => metricValue(member, metric)), metric === "rate" ? 0.01 : 1);
  const unit = metrics.find((item) => item.id === metric)!.unit;

  if (members.length === 0) return <EmptyState title="No rankings yet">Nobody posted in this period.</EmptyState>;

  return (
    <>
      <div className="segmented" role="group" aria-label="Rank by">
        {metrics.map((item) => (
          <button type="button" className={metric === item.id ? "segment-button active" : "segment-button"} key={item.id} onClick={() => setMetric(item.id)} aria-pressed={metric === item.id}>
            {item.label}
          </button>
        ))}
      </div>
      <ol className="ranking-list" aria-label={`Ranked by ${unit}`}>
        {sorted.map((member, index) => {
          const value = metricValue(member, metric);
          const isSelf = member.id === selfId;
          return (
            <li key={member.id}>
              <Link className={isSelf ? "ranking-row card is-self" : "ranking-row card"} href={withPeriodSelection(`/people/${member.id}`, periodSelection)}>
                <span className="rank-number">{index + 1}</span>
                <Avatar name={member.name} initials={member.initials} color={member.color} src={member.avatarUrl} />
                <span className="ranking-name">
                  <strong>{member.name}{isSelf && <span className="self-pill">You</span>}</strong>
                  <span className="ranking-bar" aria-hidden="true"><span style={{ width: `${Math.max((value / max) * 100, 2)}%` }} /></span>
                </span>
                <span className="ranking-value">
                  <strong>{metric === "rate" ? formatRate(member.favoriteRate) : fullNumber(value)}</strong>
                  <small>{unit}</small>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
