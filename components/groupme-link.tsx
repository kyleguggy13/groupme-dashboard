"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { LinkRequest } from "@/lib/admin-data";

/** Owner only: approve or reject members' GroupMe links. */
export function LinkRequestReview({ requests }: { requests: LinkRequest[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(requests);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");

  async function review(request: LinkRequest, approve: boolean) {
    if (!approve && !window.confirm(`Reject ${request.memberName}'s GroupMe link?`)) return;
    setSaving(request.id);
    setError("");
    try {
      const response = await fetch(`/api/groupme/requests/${request.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approve }) });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Could not save that decision.");
        return;
      }
      setRows((current) => current.filter((row) => row.id !== request.id));
      // Approving changes who is linked in Group access.
      if (approve) router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaving("");
    }
  }

  if (rows.length === 0) return <p className="link-note">No links waiting for you.</p>;
  return (
    <div className="settings-list">
      {rows.map((request) => (
        <div className="settings-list-row access-row" key={request.id}>
          <Avatar name={request.memberName} size="sm" color="violet" />
          <span className="access-row-main">
            <strong>{request.memberName}</strong>
            <small>
              Wants to link GroupMe: {request.groupMeName}
              {request.sourceName && request.sourceName !== request.groupMeName ? ` (shown as ${request.sourceName})` : ""}
            </small>
          </span>
          <span className="button-row">
            <button className="button button-primary" type="button" disabled={saving === request.id} onClick={() => review(request, true)} aria-label={`Approve ${request.memberName}'s GroupMe link`}><Check size={16} />Approve</button>
            <button className="button button-ghost" type="button" disabled={saving === request.id} onClick={() => review(request, false)} aria-label={`Reject ${request.memberName}'s GroupMe link`}><X size={16} />Reject</button>
          </span>
        </div>
      ))}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
