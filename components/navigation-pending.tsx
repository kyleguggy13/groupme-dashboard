"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useTransition, type ReactNode } from "react";

interface PendingNavigation {
  /** True while a period or filter change is loading the next page. */
  isPending: boolean;
  /** Navigates in a transition, keeping the scroll position, so the shell can dim stale content. */
  navigate: (href: string) => void;
}

const PendingNavigationContext = createContext<PendingNavigation>({ isPending: false, navigate: () => {} });

export function PendingNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const navigate = useCallback((href: string) => startTransition(() => router.push(href, { scroll: false })), [router]);
  const value = useMemo(() => ({ isPending, navigate }), [isPending, navigate]);
  return <PendingNavigationContext.Provider value={value}>{children}</PendingNavigationContext.Provider>;
}

export function usePendingNavigation(): PendingNavigation {
  return useContext(PendingNavigationContext);
}

/** The page area: dimmed and marked busy while the next period loads. */
export function PendingMain({ children }: { children: ReactNode }) {
  const { isPending } = usePendingNavigation();
  return (
    <main className="app-main" data-pending={isPending || undefined} aria-busy={isPending}>
      <span className="sr-only" role="status">{isPending ? "Loading the selected period" : ""}</span>
      {children}
    </main>
  );
}
