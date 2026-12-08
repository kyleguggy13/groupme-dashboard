"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChartNoAxesColumnIncreasing, Clock3, House, Settings, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import type { Viewer } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import { PendingMain, PendingNavigationProvider } from "@/components/navigation-pending";
import { OfflineBanner } from "@/components/offline-banner";
import { PeriodPicker } from "@/components/period-picker";
import { withPeriodSelection } from "@/lib/period-link";

/** `matches` lists the path prefixes that light up each item. Member pages are reached from Rankings. */
const navigation = [
  { href: "/", label: "Home", icon: House, matches: [] as string[] },
  { href: "/rankings", label: "Rankings", icon: ChartNoAxesColumnIncreasing, matches: ["/rankings", "/people"] },
  { href: "/timeline", label: "Timeline", icon: Clock3, matches: ["/timeline"] },
  { href: "/recap", label: "Recap", icon: Sparkles, matches: ["/recap"] },
];

export function AppShell({ children, viewer, years }: { children: ReactNode; viewer: Viewer; years: number[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const periodSelection = {
    period: searchParams.get("period"),
    from: searchParams.get("from"),
    to: searchParams.get("to"),
  };
  const periodHref = (href: string) => withPeriodSelection(href, periodSelection);
  const items = navigation.map(({ matches, ...item }) => ({
    ...item,
    href: periodHref(item.href),
    active: item.href === "/" ? pathname === "/" : matches.some((prefix) => pathname.startsWith(prefix)),
  }));
  const settingsActive = pathname.startsWith("/admin");

  return (
    <PendingNavigationProvider>
      <div className="app-shell">
        <OfflineBanner />
        <aside className="desktop-sidebar">
          <Brand href={periodHref("/")} />
          <div className="group-stamp">
            <span className="eyebrow">Group recap</span>
            <strong>{viewer.groupName}</strong>
          </div>
          <PeriodPicker years={years} />
          <nav aria-label="Primary navigation">
            {items.map(({ href, label, icon: Icon, active }) => (
              <Link className={active ? "nav-link active" : "nav-link"} href={href} key={label} aria-current={active ? "page" : undefined}>
                <Icon size={20} aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </nav>
          <Link className={settingsActive ? "sidebar-profile active" : "sidebar-profile"} href={periodHref("/admin")} aria-current={settingsActive ? "page" : undefined}>
            <Avatar name={viewer.name} src={viewer.avatarUrl} size="sm" color="mint" />
            <span><strong>{viewer.name}</strong><small>{viewer.role}</small></span>
            <Settings size={17} aria-hidden="true" />
          </Link>
        </aside>
        <header className="mobile-topbar">
          <Brand href={periodHref("/")} />
          <div className="mobile-topbar-actions">
            <PeriodPicker years={years} />
            <Link href={periodHref("/admin")} aria-label="Open settings"><Avatar name={viewer.name} src={viewer.avatarUrl} size="sm" color="mint" /></Link>
          </div>
        </header>
        <PendingMain>{children}</PendingMain>
        <nav className="bottom-nav" aria-label="Primary navigation">
          {items.map(({ href, label, icon: Icon, active }) => (
            <Link className={active ? "bottom-link active" : "bottom-link"} href={href} key={label} aria-current={active ? "page" : undefined}>
              <Icon size={21} strokeWidth={active ? 2.7 : 2} aria-hidden="true" /><span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </PendingNavigationProvider>
  );
}
