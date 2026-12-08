"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import type { AccessMember } from "@/lib/admin-data";
import type { MemberRole } from "@/lib/types";

interface AccessManagerProps {
  members: AccessMember[];
  viewerId: string;
  /** Owner only: change roles and transfer ownership. */
  canManage: boolean;
  /** Owner or admin: link accounts to GroupMe identities. */
  canLink: boolean;
  sourceMembers: Array<{ id: string; name: string }>;
}

export function AccessManager({ members, viewerId, canManage, canLink, sourceMembers }: AccessManagerProps) {
  const router = useRouter();
  const [rows, setRows] = useState(members);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");

  async function patch(member: AccessMember, body: Record<string, unknown>): Promise<boolean> {
    setSaving(member.id);
    setError("");
    try {
      const response = await fetch(`/api/members/${member.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not save that change.");
        return false;
      }
      return true;
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      return false;
    } finally {
      setSaving("");
    }
  }

  async function changeRole(member: AccessMember, role: MemberRole) {
    if (role === "owner" && !window.confirm(`Transfer ownership to ${member.name}? You will become an admin.`)) return;
    if (!(await patch(member, { role }))) return;
    setRows((current) => current.map((row) => (row.id === member.id ? { ...row, role } : role === "owner" && row.userId === viewerId ? { ...row, role: "admin" } : row)));
  }

  async function changeSource(member: AccessMember, sourceMemberId: string | null) {
    if (!(await patch(member, { sourceMemberId }))) return;
    setRows((current) => current.map((row) => (row.id === member.id ? { ...row, sourceMemberId } : row)));
    // The viewer's own recap (Home, Rankings) depends on this link.
    if (member.userId === viewerId) router.refresh();
  }

  const linkedTo = new Map(rows.flatMap((row) => (row.sourceMemberId ? [[row.sourceMemberId, row.id] as const] : [])));
  const sourceName = (id: string | null) => sourceMembers.find((source) => source.id === id)?.name;

  return (
    <div className="settings-list">
      {rows.map((member) => {
        const isViewer = member.userId === viewerId;
        return (
          <div className="settings-list-row access-row" key={member.id}>
            <Avatar name={member.name} size="sm" color={member.role === "owner" ? "yellow" : "violet"} />
            <span className="access-row-main">
              <strong>{member.name}{isViewer ? " (you)" : ""}</strong>
              {canLink ? (
                <label className="identity-picker">
                  <span>GroupMe</span>
                  <select
                    value={member.sourceMemberId ?? ""}
                    disabled={saving === member.id}
                    aria-label={`GroupMe identity for ${member.name}`}
                    onChange={(event) => changeSource(member, event.target.value || null)}
                  >
                    <option value="">Not linked</option>
                    {sourceMembers.map((source) => {
                      const takenBy = linkedTo.get(source.id);
                      return (
                        <option key={source.id} value={source.id} disabled={Boolean(takenBy && takenBy !== member.id)}>
                          {source.name}{takenBy && takenBy !== member.id ? " (linked)" : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
              ) : (
                <small>{sourceName(member.sourceMemberId) ? `GroupMe: ${sourceName(member.sourceMemberId)}` : "GroupMe not linked"}</small>
              )}
            </span>
            {canManage && !isViewer ? (
              <select className="role-select" aria-label={`Role for ${member.name}`} value={member.role} disabled={saving === member.id} onChange={(event) => changeRole(member, event.target.value as MemberRole)}>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
                <option value="owner">Owner</option>
              </select>
            ) : (
              <span className="role-pill">{member.role}</span>
            )}
          </div>
        );
      })}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
