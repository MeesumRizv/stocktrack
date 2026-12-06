"use client";

import { Bell, Menu, Plus, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { InventoryProvider, StoreReady, useInventoryMaybe } from "@/lib/store";
import { NotificationsMenu } from "./NotificationsMenu";
import { pageTitle, Sidebar } from "./Sidebar";
import { buttonPrimary } from "./ui";
import { UIProvider, useUI } from "./UIProvider";

/**
 * Sidebar + top bar around every page. Data and dialogs are shared across pages.
 * The frame renders on the server too; data-driven parts appear once the
 * browser has loaded the store (pages show their own skeletons until then).
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <InventoryProvider>
      <UIProvider>
        <Shell>{children}</Shell>
      </UIProvider>
    </InventoryProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const inventory = useInventoryMaybe();
  const { openLog } = useUI();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const storeName = inventory?.state.storeName;
  const attention = inventory ? inventory.rows.filter((r) => r.status.priority !== "ok").length : 0;
  const badges = { "/inventory": attention };
  const today = inventory
    ? new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
    : null;

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block print:hidden">
        <Sidebar storeName={storeName} badges={badges} />
      </aside>

      {menuOpen && (
        <MobileNav onClose={() => setMenuOpen(false)}>
          <Sidebar storeName={storeName} badges={badges} onNavigate={() => setMenuOpen(false)} />
        </MobileNav>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-line bg-page/85 backdrop-blur-md print:hidden">
          <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="-ml-1 grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink lg:hidden"
            >
              <Menu aria-hidden className="size-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg leading-tight font-semibold text-ink">{pageTitle(pathname)}</h1>
              <p className="h-4 truncate text-xs text-muted">{storeName && today ? `${storeName} · ${today}` : ""}</p>
            </div>
            <StoreReady
              fallback={
                <span aria-hidden className="grid size-9 place-items-center rounded-lg border border-line bg-surface text-muted">
                  <Bell className="size-4" />
                </span>
              }
            >
              <NotificationsMenu />
            </StoreReady>
            <button type="button" onClick={() => openLog()} disabled={!inventory} className={buttonPrimary}>
              <Plus aria-hidden className="size-4" strokeWidth={2.5} />
              <span className="hidden sm:inline">Log stock</span>
              <span className="sr-only sm:hidden">Log stock</span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

/** Slide-in navigation for small screens, as a modal dialog (focus trap + Esc for free). */
function MobileNav({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-0 bg-transparent p-0 backdrop:bg-black/40"
    >
      <div className="relative h-full">
        {children}
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close menu"
          className="absolute top-4 right-3 grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </dialog>
  );
}
