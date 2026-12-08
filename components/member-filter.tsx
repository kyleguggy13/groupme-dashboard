"use client";

import { ChevronDown } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { usePendingNavigation } from "@/components/navigation-pending";

export function MemberFilter({ members }: { members: Array<{ id: string; name: string }> }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const { isPending, navigate } = usePendingNavigation();
  const value = search.get("member") ?? "all";
  return (
    <label className="member-filter">
      <span>Showing</span>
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
        <option value="all">Everyone</option>
        {members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
      </select>
      <ChevronDown size={15} aria-hidden="true" />
    </label>
  );
}
