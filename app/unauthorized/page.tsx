import Link from "next/link";
import { Clock3, LockKeyhole } from "lucide-react";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import { isDemoMode } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Request access" };

type RequestState = "none" | "pending" | "rejected";

async function currentRequest(): Promise<{ signedIn: boolean; email: string; state: RequestState }> {
  if (isDemoMode) return { signedIn: true, email: "jamie@example.com", state: "none" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { signedIn: false, email: "", state: "none" };
  const { data } = await supabase.from("access_requests").select("status").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const state: RequestState = data?.status === "pending" ? "pending" : data?.status === "rejected" ? "rejected" : "none";
  return { signedIn: true, email: user.email ?? "", state };
}

export default async function UnauthorizedPage({ searchParams }: { searchParams: Promise<{ reason?: string; request?: string }> }) {
  const { reason, request } = await searchParams;
  const { signedIn, email, state } = await currentRequest();
  const pending = state === "pending" || request === "sent";
  return (
    <main className="auth-page">
      <section className="auth-card card">
        <Brand />
        <div className="empty-state" style={{ padding: "38px 0 5px" }}>
          <span className="empty-state-icon">{pending ? <Clock3 size={28} /> : <LockKeyhole size={28} />}</span>
          {!signedIn ? (
            <>
              <h2>Sign in to ask for access</h2>
              <p>Sign in with Google, then the group owner approves you.</p>
              <Link className="button button-primary" href="/login">Sign in</Link>
            </>
          ) : pending ? (
            <>
              <h2>Waiting for the group owner</h2>
              <p>Your request is in. Once the owner approves {email || "your account"} and matches it to your GroupMe name, the recap opens here.</p>
              <SignOutButton />
            </>
          ) : (
            <>
              <h2>{state === "rejected" ? "The owner didn't approve your last request" : "Ask the group owner to let you in"}</h2>
              <p>You&apos;re signed in as {email || "a Google account"}, which isn&apos;t in this group yet. The owner approves each person and picks which GroupMe member they are.</p>
              {reason && <p className="link-note link-note-alert" role="alert">{reason}</p>}
              {request === "failed" && <p className="link-note link-note-alert" role="alert">Your request didn&apos;t go through. Try again in a minute.</p>}
              <form action="/api/access-requests" method="post" className="button-row" style={{ justifyContent: "center" }}>
                <button className="button button-primary" type="submit">{state === "rejected" ? "Ask again" : "Request access"}</button>
                <Link className="button button-ghost" href="/login">Use another account</Link>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
