"use client";

import { Bell, BellOff, CheckCheck, ClipboardList } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { alertKey, fmtQty, PRIORITY_LABEL } from "@/lib/inventory";
import { useInventory } from "@/lib/store";
import type { Priority } from "@/lib/types";
import { PriorityBadge } from "./ui";
import { useUI } from "./UIProvider";

const GROUPS: Priority[] = ["urgent", "high", "medium"];

export function NotificationsMenu() {
  const { rows, state, markAlertsSeen } = useInventory();
  const { openItem, openOrderList } = useUI();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const seen = new Set(state.seenAlerts);
  const alerts = rows
    .filter((r) => r.status.priority !== "ok")
    .map((r) => ({ ...r, key: alertKey(r.item.id, r.status.priority) }))
    .map((r) => ({ ...r, unread: !seen.has(r.key) }));
  const unread = alerts.filter((a) => a.unread);
  const unreadSerious = unread.some((a) => a.status.priority === "urgent" || a.status.priority === "high");

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label =
    unread.length > 0 ? `Notifications, ${unread.length} unread` : alerts.length ? "Notifications, all read" : "Notifications";

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`relative grid size-9 place-items-center rounded-lg border border-line text-ink-2 transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          open ? "bg-surface-2 text-ink" : "bg-surface"
        }`}
      >
        <Bell aria-hidden className="size-4" />
        {unread.length > 0 && (
          <span
            aria-hidden
            className={`tabular absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full px-1 text-[11px] leading-5 font-semibold text-white ${
              unreadSerious ? "bg-critical" : "bg-accent"
            }`}
          >
            {unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="fixed inset-x-2 top-16 z-40 flex max-h-[min(70vh,640px)] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[400px]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Notifications</h2>
              <p className="text-xs text-muted">
                {alerts.length === 0 ? "Nothing needs ordering" : `${unread.length} unread · ${alerts.length} active`}
              </p>
            </div>
            {unread.length > 0 && (
              <button
                type="button"
                onClick={() => markAlertsSeen(unread.map((a) => a.key))}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
              >
                <CheckCheck aria-hidden className="size-3.5" />
                Mark all as read
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {alerts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <BellOff aria-hidden className="size-7 text-muted" />
                <p className="text-sm font-medium text-ink">You&apos;re all caught up</p>
                <p className="text-xs text-muted">You&apos;ll be notified here when stock runs low.</p>
              </div>
            ) : (
              GROUPS.map((priority) => {
                const group = alerts.filter((a) => a.status.priority === priority);
                if (!group.length) return null;
                return (
                  <section key={priority} aria-label={PRIORITY_LABEL[priority]}>
                    <h3 className="sticky top-0 z-10 border-b border-line bg-surface-2 px-4 py-1.5 text-[11px] font-semibold tracking-wide text-ink-2 uppercase">
                      {PRIORITY_LABEL[priority]} · {group.length}
                    </h3>
                    <ul className="divide-y divide-line">
                      {group.map(({ item, status, unread: isUnread }) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              openItem(item.id);
                              setOpen(false);
                            }}
                            className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none ${
                              isUnread ? "" : "opacity-70"
                            }`}
                          >
                            <span className="mt-1.5 size-2 shrink-0">
                              {isUnread && <span className="block size-2 rounded-full bg-accent" />}
                              <span className="sr-only">{isUnread ? "Unread: " : ""}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-2">
                                <span className={`truncate text-[13px] text-ink ${isUnread ? "font-semibold" : "font-medium"}`}>
                                  {item.name}
                                </span>
                                <PriorityBadge priority={status.priority} size="sm" />
                              </span>
                              <span className="mt-0.5 block text-xs text-ink-2">{status.reason}</span>
                              <span className="mt-1 block text-xs text-muted">
                                {item.isPrepared ? "Make" : "Order"} {fmtQty(status.suggestedQty, item.unit)}
                                {item.isPrepared ? " in the kitchen" : ` from ${item.supplier}`}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })
            )}
          </div>

          {alerts.some((a) => !a.item.isPrepared) && (
            <div className="border-t border-line p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openOrderList();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
              >
                <ClipboardList aria-hidden className="size-4" />
                Build supplier order list
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
