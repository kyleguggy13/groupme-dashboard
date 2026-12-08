import { BadgeCheck, Download, KeyRound, Link2, Settings2, ShieldCheck, Smartphone, UsersRound } from "lucide-react";
import { AccessManager } from "@/components/access-manager";
import { Avatar } from "@/components/avatar";
import { GroupSettings } from "@/components/group-settings";
import { LinkRequestReview } from "@/components/groupme-link";
import { ImportWizard } from "@/components/import-wizard";
import { InviteManager } from "@/components/invite-manager";
import { SignOutButton } from "@/components/sign-out-button";
import { getAccessMembers, getLinkRequests, getMyLinkRequest, getSourceMembers, type MyLinkRequest } from "@/lib/admin-data";
import { getViewer } from "@/lib/auth";
import { groupMeClientId, linkSecret } from "@/lib/groupme-link";
import { isDemoMode } from "@/lib/supabase/env";

export const metadata = { title: "Admin & settings" };

/** What the settings page says after GroupMe sends the member back. */
const LINK_OUTCOMES: Record<string, { text: string; alert?: boolean }> = {
  pending: { text: "Got it. The group owner needs to approve this link before your recap uses it." },
  cancelled: { text: "GroupMe sign-in was cancelled, so nothing changed.", alert: true },
  expired: { text: "That GroupMe sign-in took too long or started in another browser. Try again.", alert: true },
  failed: { text: "GroupMe didn't return your account. Try again in a minute.", alert: true },
  "not-in-group": { text: "That GroupMe account isn't in this group's latest export. Ask an admin to refresh the data, or sign in with the GroupMe account you use in this group.", alert: true },
  taken: { text: "That GroupMe account is already linked to another member. Ask the group owner to sort it out.", alert: true },
  "already-linked": { text: "Your account is already linked to that GroupMe account." },
  unavailable: { text: "GroupMe linking isn't set up on this site yet.", alert: true },
};

function linkStatus(request: MyLinkRequest | null, linkedName: string | undefined): string {
  if (request?.status === "pending") return `Waiting for the group owner to approve ${request.groupMeName}.`;
  if (linkedName) return `Your recap uses the GroupMe member ${linkedName}.`;
  if (request?.status === "rejected") return "The group owner didn't approve your last GroupMe link.";
  return "Sign in to GroupMe once so your recap knows which member is you. The group owner approves each link.";
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ groupme?: string }> }) {
  const viewer = await getViewer();
  const { groupme } = await searchParams;
  const [accessMembers, sourceMembers, linkRequests, myLinkRequest] = await Promise.all([getAccessMembers(viewer), getSourceMembers(viewer), getLinkRequests(viewer), getMyLinkRequest(viewer)]);
  const canAdmin = viewer.role === "owner" || viewer.role === "admin";
  const linkingEnabled = isDemoMode || Boolean(groupMeClientId() && linkSecret());
  const linkedName = sourceMembers.members.find((member) => member.id === viewer.sourceMemberId)?.name;
  const outcome = groupme ? LINK_OUTCOMES[groupme] : undefined;
  return (
    <div className="page-wrap">
      <header className="page-header"><div><span className="eyebrow">Private controls</span><h1>Settings</h1><p>Manage the recap without exposing the chat.</p></div></header>
      <div className="admin-grid">
        <div>{canAdmin && <section className="settings-card card" id="refresh-data"><h2><Download size={20}/>Refresh group data</h2><p>Upload the latest official GroupMe export. The current recap stays live until the replacement passes validation.</p><ImportWizard viewer={viewer} defaultExcluded={sourceMembers.excluded}/></section>}</div>
        <div style={{display:"grid",gap:16}}>
          {linkingEnabled && (
            <section className="settings-card card" id="groupme">
              <h2><Link2 size={20}/>Link your GroupMe</h2>
              <p>{linkStatus(myLinkRequest, linkedName)}</p>
              {outcome && <p className={outcome.alert ? "link-note link-note-alert" : "link-note"} role={outcome.alert ? "alert" : "status"}>{outcome.text}</p>}
              <form action="/auth/groupme/start" method="post">
                <button className="button button-primary" type="submit" disabled={isDemoMode}>{linkedName || myLinkRequest?.status === "pending" ? "Link a different GroupMe account" : "Link your GroupMe"}</button>
              </form>
              <p className="link-note" style={{marginTop:12,marginBottom:0}}>DataBoard only reads your GroupMe user ID and name, then forgets the sign-in. It never reads or keeps your messages.</p>
            </section>
          )}
          {viewer.role === "owner" && linkingEnabled && <section className="settings-card card" id="groupme-requests"><h2><BadgeCheck size={20}/>GroupMe link requests</h2><p>Approve a link only when the GroupMe account belongs to that person. Approving sets which member their recap uses.</p><LinkRequestReview requests={linkRequests}/></section>}
          {canAdmin && <section className="settings-card card"><h2><KeyRound size={20}/>Invite a member</h2><p>Each invite is locked to one Google email and GroupMe identity.</p><InviteManager members={sourceMembers.members}/></section>}
          <section className="settings-card card" id="group-access"><h2><UsersRound size={20}/>Group access</h2><p>Members can view the recap. Admins can also invite, import, and link each account to its GroupMe identity. Only the owner can transfer ownership.</p><AccessManager members={accessMembers} viewerId={viewer.id} canManage={viewer.role === "owner"} canLink={canAdmin} sourceMembers={sourceMembers.members}/></section>
          <section className="settings-card card"><h2><ShieldCheck size={20}/>Your access</h2><div className="settings-list"><div className="settings-list-row"><Avatar name={viewer.name} src={viewer.avatarUrl} color="mint"/><span><strong>{viewer.name}</strong><small>{viewer.email}</small></span><span className="role-pill">{viewer.role}</span></div></div><div className="button-row" style={{marginTop:14}}><SignOutButton/></div></section>
          <section className="settings-card card"><h2><Smartphone size={20}/>Install DataBoard</h2><p>On iPhone, use Share → Add to Home Screen. On Android, open the browser menu and choose Install app.</p></section>
          <section className="settings-card card"><h2><Settings2 size={20}/>Group defaults</h2><GroupSettings groupId={viewer.groupId} initialTimezone={viewer.groupTimezone} canEdit={viewer.role === "owner"}/></section>
        </div>
      </div>
    </div>
  );
}
