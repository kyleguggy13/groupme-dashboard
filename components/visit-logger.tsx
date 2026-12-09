"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";

/**
 * Logs each dashboard page a signed-in member opens (path only, no query string)
 * to the owner's visit log. It renders inside the dashboard layout, which only
 * signed-in members with access reach. Failures are ignored so a missed log
 * never gets in the way of the page.
 */
export function VisitLogger() {
  const pathname = usePathname();
  useEffect(() => {
    if (isDemoMode || !pathname) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    try {
      void createClient().rpc("log_page_visit", { p_path: pathname }).then(() => undefined, () => undefined);
    } catch {
      // Supabase isn't configured in this environment; nothing to log.
    }
  }, [pathname]);
  return null;
}
