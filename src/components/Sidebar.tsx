"use client";

import { Boxes, History, LayoutDashboard, Package, Settings, Video, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/activity", label: "Activity", icon: History },
  { href: "/cameras", label: "Cameras", icon: Video },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function pageTitle(pathname: string): string {
  return NAV.find((n) => n.href === pathname)?.label ?? "StockTrack";
}

/**
 * Left navigation. `badges` (counts per href) and `storeName` are optional so the
 * server-rendered skeleton can show the same sidebar before data loads.
 */
export function Sidebar({
  storeName,
  badges = {},
  onNavigate,
}: {
  storeName?: string;
  badges?: Record<string, number>;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col gap-6 border-r border-line bg-surface px-3 py-4">
      <div className="flex items-center gap-3 px-2">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink">
          <Boxes aria-hidden className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[15px] leading-tight font-semibold text-ink">StockTrack</p>
          <p className="truncate text-xs text-muted">{storeName ?? " "}</p>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1">
        <ul className="flex flex-col gap-0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            const badge = badges[href];
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    active ? "bg-accent-soft text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                  }`}
                >
                  <Icon aria-hidden className={`size-[18px] ${active ? "text-accent" : "text-muted"}`} />
                  <span className="flex-1">{label}</span>
                  {badge ? (
                    <span className="tabular rounded-full bg-surface-2 px-1.5 text-xs leading-5 font-semibold text-ink-2 ring-1 ring-line">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="rounded-lg border border-line bg-surface-2/50 px-3 py-2.5 text-xs text-muted">
        <p className="font-medium text-ink-2">Demo mode</p>
        <p className="mt-0.5">Camera feeds are simulated. Anything you log is saved to the database.</p>
      </div>
    </div>
  );
}
