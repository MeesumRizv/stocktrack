"use client";

import { ChefHat, DollarSign, ShoppingCart, Trash2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { eventCost, fmtMoney, fmtQty, isToday } from "@/lib/inventory";
import type { DaySummary, Item, StockEvent } from "@/lib/types";
import type { ItemRow } from "@/lib/store";

export function StatTiles({
  rows,
  events,
  week,
  itemsById,
}: {
  rows: ItemRow[];
  events: StockEvent[];
  week: DaySummary[];
  itemsById: Map<string, Item>;
}) {
  const stockValue = rows.reduce((sum, { item }) => sum + item.onHand * item.unitCost, 0);

  const urgent = rows.filter((r) => r.status.priority === "urgent").length;
  const high = rows.filter((r) => r.status.priority === "high").length;
  const medium = rows.filter((r) => r.status.priority === "medium").length;

  const today = events.filter((e) => isToday(e.timestamp));
  const wastedToday = today.filter((e) => e.type === "wasted").reduce((s, e) => s + eventCost(e, itemsById), 0);
  const wasteEvents = today.filter((e) => e.type === "wasted").length;
  const avgWaste = week.length ? week.reduce((s, d) => s + d.wastedCost, 0) / week.length : 0;

  // Group today's production by item: "Coleslaw 6 kg".
  const produced = new Map<string, number>();
  for (const e of today) if (e.type === "produced") produced.set(e.itemId, (produced.get(e.itemId) ?? 0) + e.quantity);
  const producedBatches = today.filter((e) => e.type === "produced").length;
  const producedSummary = [...produced.entries()]
    .map(([id, qty]) => {
      const item = itemsById.get(id);
      return item ? `${item.name} ${fmtQty(qty, item.unit)}` : null;
    })
    .filter(Boolean)
    .join(", ");

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <Tile icon={DollarSign} label="Stock on hand" value={fmtMoney(stockValue, { cents: false })}>
        {rows.length} items tracked, valued at cost
      </Tile>
      <Tile
        icon={ShoppingCart}
        label="Needs ordering"
        value={`${urgent + high} ${urgent + high === 1 ? "item" : "items"}`}
      >
        {urgent} urgent · {high} high · {medium} to watch
      </Tile>
      <Tile icon={Trash2} label="Wasted today" value={fmtMoney(wastedToday, { cents: true })}>
        {wasteEvents} {wasteEvents === 1 ? "entry" : "entries"} so far · 7-day average {fmtMoney(avgWaste, { cents: false })}
        /day
      </Tile>
      <Tile
        icon={ChefHat}
        label="Made in kitchen today"
        value={`${producedBatches} ${producedBatches === 1 ? "batch" : "batches"}`}
      >
        {producedSummary || "Nothing logged yet"}
      </Tile>
    </div>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  children,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3.5 sm:px-5 sm:py-4">
      <div className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
        <Icon aria-hidden className="size-4 text-muted" />
        {label}
      </div>
      <div className="mt-2 text-2xl leading-none sm:text-[28px] font-semibold tracking-tight text-ink">{value}</div>
      <p className="mt-2 text-xs text-muted sm:text-[13px]">{children}</p>
    </div>
  );
}
