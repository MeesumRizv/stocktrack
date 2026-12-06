import { toDateKey } from "./dates";
import type { DaySummary, Item, StockEvent, WasteByItem } from "./types";

/** Used (sold + wasted) and wasted cost per day for the last `days` full days, oldest first. Today is excluded. */
export function buildWeek(events: StockEvent[], itemsById: Map<string, Item>, now: Date = new Date(), days = 7): DaySummary[] {
  const byDay = new Map<string, DaySummary>();
  for (let i = days; i >= 1; i--) {
    const key = toDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
    byDay.set(key, { date: key, usedCost: 0, wastedCost: 0 });
  }
  for (const e of events) {
    if (e.type !== "sold" && e.type !== "wasted") continue;
    const day = byDay.get(toDateKey(new Date(e.timestamp)));
    const item = itemsById.get(e.itemId);
    if (!day || !item) continue;
    const cost = e.quantity * item.unitCost;
    day.usedCost += cost;
    if (e.type === "wasted") day.wastedCost += cost;
  }
  return [...byDay.values()];
}

/** Waste cost per item over the same days as `buildWeek`: the top `top` items, then everything else as "other". */
export function buildWasteByItem(
  events: StockEvent[],
  itemsById: Map<string, Item>,
  now: Date = new Date(),
  days = 7,
  top = 6,
): WasteByItem[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).getTime();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const totals = new Map<string, number>();
  for (const e of events) {
    if (e.type !== "wasted") continue;
    const t = new Date(e.timestamp).getTime();
    const item = itemsById.get(e.itemId);
    if (t < start || t >= end || !item) continue;
    totals.set(e.itemId, (totals.get(e.itemId) ?? 0) + e.quantity * item.unitCost);
  }
  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const result: WasteByItem[] = sorted.slice(0, top).map(([itemId, cost]) => ({ itemId, cost }));
  const other = sorted.slice(top).reduce((s, [, cost]) => s + cost, 0);
  if (other > 0) result.push({ itemId: "other", cost: other });
  return result;
}
