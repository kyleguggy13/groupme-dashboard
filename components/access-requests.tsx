"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { AccessRequest } from "@/lib/admin-data";

interface AccessRequestsProps {
  requests: AccessRequest[];
  /** GroupMe members not yet linked to an account. */
  sourceMembers: Array<{ id: string; name: string }>;
}

/** Owner only: let a Google account in and choose which GroupMe member they are, or turn them away. */
export function AccessRequests({ requests, sourceMembers }: AccessRequestsProps) {
  const router = useRouter();
  const [rows, setRows] = useState(requests);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [taken, setTaken] = useState<string[]>([]);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");

  async function review(request: AccessRequest, approve: boolean) {
    const sourceMemberId = choices[request.id] ?? "";
    if (!approve && !window.confirm(`Turn away ${request.name} (${request.email})?`)) return;
    setSaving(request.id);
    setError("");
    try {
      const response = await fetch(`/api/access-requests/${request.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(approve ? { approve, sourceMemberId } : { approve }) });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not save that decision.");
        return;
      }
      setRows((current) => current.filter((row) => row.id !== request.id));
      if (approve) {
        setTaken((current) => [...current, sourceMemberId]);
        // The new member shows up in Group access.
        router.refresh();
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaving("");
    }
  }

  if (rows.length === 0) return <p className="link-note">Nobody is waiting for access.</p>;
  const available = sourceMembers.filter((source) => !taken.includes(source.id));
  return (
    <div className="settings-list">
      {rows.map((request) => (
        <div className="settings-list-row access-row" key={request.id}>
          <Avatar name={request.name} src={request.avatarUrl} size="sm" color="violet" />
          <span className="access-row-main">
            <strong>{request.name}</strong>
            <small>{request.email}</small>
            <label className="identity-picker">
              <span>GroupMe</span>
              <select
                value={choices[request.id] ?? ""}
                disabled={saving === request.id}
                aria-label={`GroupMe member for ${request.name}`}
                onChange={(event) => setChoices((current) => ({ ...current, [request.id]: event.target.value }))}
              >
                <option value="">Choose a member</option>
                {available.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
              </select>
            </label>
            <span className="button-row">
              <button className="button button-primary" type="button" disabled={saving === request.id || !choices[request.id]} onClick={() => review(request, true)} aria-label={`Approve ${request.name}`}><Check size={16} />Approve</button>
              <button className="button button-ghost" type="button" disabled={saving === request.id} onClick={() => review(request, false)} aria-label={`Turn away ${request.name}`}><X size={16} />Turn away</button>
            </span>
          </span>
        </div>
      ))}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
