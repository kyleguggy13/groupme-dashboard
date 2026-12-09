"use client";

import { ChevronDown } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { usePendingNavigation } from "@/components/navigation-pending";

/** Picks one member through the ?member= query; the first option clears it. */
export function MemberFilter({ members, label = "Showing", allLabel = "Everyone" }: { members: Array<{ id: string; name: string }>; label?: string; allLabel?: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const { isPending, navigate } = usePendingNavigation();
  const value = search.get("member") ?? "all";
  return (
    <label className="member-filter">
      <span>{label}</span>
      <select
        value={value}
        disabled={isPending}
        onChange={(event) => {
          const next = new URLSearchParams(search.toString());
          if (event.target.value === "all") next.delete("member");
          else next.set("member", event.target.value);
          navigate(`${pathname}?${next.toString()}`);
        }}
      >
        <option value="all">{allLabel}</option>
        {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
      </select>
      <ChevronDown size={15} aria-hidden="true" />
    </label>
  );
}
