"use client";

import { ChefHat, PackagePlus, ShoppingBag, Trash2, type LucideIcon } from "lucide-react";
import { eventCost, fmtMoney, isToday } from "@/lib/inventory";
import { useInventory } from "@/lib/store";
import type { EventType } from "@/lib/types";
import { ActivityFeed } from "../ActivityFeed";

const SUMMARY: { type: EventType; label: string; icon: LucideIcon }[] = [
  { type: "sold", label: "Sold", icon: ShoppingBag },
  { type: "wasted", label: "Wasted", icon: Trash2 },
  { type: "produced", label: "Made in kitchen", icon: ChefHat },
  { type: "received", label: "Received", icon: PackagePlus },
];

export function ActivityPage() {
  const { state, itemsById } = useInventory();
  const today = state.events.filter((e) => isToday(e.timestamp));

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SUMMARY.map(({ type, label, icon: Icon }) => {
          const events = today.filter((e) => e.type === type);
          const value = events.reduce((s, e) => s + eventCost(e, itemsById), 0);
          return (
            <div key={type} className="rounded-xl border border-line bg-surface px-4 py-3">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
                <Icon aria-hidden className="size-4 text-muted" />
                {label} today
              </div>
              <p className="mt-1.5 text-xl font-semibold text-ink">{fmtMoney(value)}</p>
              <p className="text-xs text-muted">
                {events.length} {events.length === 1 ? "entry" : "entries"} · at cost
              </p>
            </div>
          );
        })}
      </div>
      <ActivityFeed events={state.events} itemsById={itemsById} limit={40} showTypeFilter />
    </div>
  );
}
