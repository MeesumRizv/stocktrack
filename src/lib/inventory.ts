import type { EventSource, EventType, Item, Priority, StockEvent, Unit } from "./types";
import { toDateKey } from "./dates";

/* ------------------------------------------------------------------ */
/* Reorder logic                                                       */
/* ------------------------------------------------------------------ */

export interface ItemStatus {
  priority: Priority;
  /** Days the current stock lasts at the average usage rate. Infinity if usage is unknown. */
  daysLeft: number;
  /** Suggested amount to order (or make), rounded up to whole packs. 0 when not needed. */
  suggestedQty: number;
  /** One plain-language line explaining the priority. */
  reason: string;
}

/**
 * How urgently an item needs ordering:
 * - urgent: out of stock, or it runs out before a new delivery could arrive
 * - high:   at or below its reorder point
 * - medium: runs out within two days after the delivery lead time
 * - ok:     everything else
 */
export function getItemStatus(item: Item): ItemStatus {
  const { onHand, avgDailyUsage, leadTimeDays, reorderPoint, parLevel, packSize, unit } = item;
  const daysLeft = avgDailyUsage > 0 ? onHand / avgDailyUsage : Infinity;

  let priority: Priority;
  if (onHand <= 0 || daysLeft <= leadTimeDays) priority = "urgent";
  else if (onHand <= reorderPoint) priority = "high";
  else if (daysLeft <= leadTimeDays + 2) priority = "medium";
  else priority = "ok";

  // Enough to get back to par level after covering usage while the order is on its way.
  const needed = parLevel - onHand + avgDailyUsage * leadTimeDays;
  const suggestedQty =
    priority === "ok" || needed <= 0 ? 0 : Math.max(packSize, Math.ceil(needed / packSize) * packSize);

  let reason: string;
  if (onHand <= 0) {
    reason = "Out of stock";
  } else if (priority === "urgent") {
    reason =
      leadTimeDays === 0
        ? `Runs out in ${fmtDuration(daysLeft)}`
        : `Runs out in ${fmtDuration(daysLeft)}, delivery takes ${plural(leadTimeDays, "day")}`;
  } else if (priority === "high") {
    reason = `At or below reorder point (${fmtQty(reorderPoint, unit)})`;
  } else if (priority === "medium") {
    const spare = daysLeft - leadTimeDays;
    reason = `About ${fmtDuration(daysLeft)} left, order within ${fmtDuration(spare)}`;
  } else {
    reason = Number.isFinite(daysLeft) ? `About ${fmtDuration(daysLeft)} of stock` : "No usage history yet";
  }

  return { priority, daysLeft, suggestedQty, reason };
}

/**
 * Identifies one alert for read/unread tracking. It includes the priority, so an
 * alert that escalates (Medium -> Urgent) shows as unread again.
 */
export function alertKey(itemId: string, priority: Priority): string {
  return `${itemId}:${priority}`;
}

export const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, ok: 3 };

export const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  ok: "OK",
};

/** How an event changes the on-hand quantity. */
export function signedQuantity(type: EventType, quantity: number): number {
  return type === "received" || type === "produced" ? quantity : -quantity;
}

/* ------------------------------------------------------------------ */
/* Aggregates                                                          */
/* ------------------------------------------------------------------ */

export function isToday(timestamp: string, now: Date = new Date()): boolean {
  return toDateKey(new Date(timestamp)) === toDateKey(now);
}

export function eventCost(event: StockEvent, itemsById: Map<string, Item>): number {
  const item = itemsById.get(event.itemId);
  return item ? item.unitCost * event.quantity : 0;
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

const WHOLE_UNITS: Unit[] = ["pcs", "box", "bag"];

export function fmtNumber(n: number, unit?: Unit): string {
  const decimals = unit && WHOLE_UNITS.includes(unit) ? 0 : 1;
  return n.toLocaleString("en-US", { maximumFractionDigits: decimals });
}

export function fmtQty(n: number, unit: Unit): string {
  return `${fmtNumber(n, unit)} ${unit}`;
}

export function fmtMoney(n: number, opts: { cents?: boolean } = {}): string {
  const cents = opts.cents ?? Math.abs(n) < 100;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
}

/** 0.4 -> "10 hours", 1 -> "1 day", 2.6 -> "2.6 days" */
export function fmtDuration(days: number): string {
  if (!Number.isFinite(days)) return "a long time";
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return plural(hours, "hour");
  }
  const rounded = Math.round(days * 10) / 10;
  return plural(rounded, "day");
}

export function fmtDays(days: number): string {
  if (!Number.isFinite(days)) return "—";
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h`;
  return `${(Math.round(days * 10) / 10).toLocaleString("en-US")}d`;
}

export function fmtTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** Time only for today ("2:05 PM"); date and time for older entries ("Dec 5, 2:05 PM"). */
export function fmtEventTime(timestamp: string, now: Date = new Date()): string {
  const d = new Date(timestamp);
  if (isToday(timestamp, now)) return fmtTime(timestamp);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function fmtRelative(timestamp: string, now: Date = new Date()): string {
  const mins = Math.round((now.getTime() - new Date(timestamp).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "2026-12-05" -> "Fri" */
export function fmtWeekday(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short" });
}

/** "2026-12-05" -> "Fri, Dec 5" */
export function fmtDayLong(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function plural(n: number, word: string): string {
  return `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
}

/* ------------------------------------------------------------------ */
/* Labels                                                              */
/* ------------------------------------------------------------------ */

export const SOURCE_LABEL: Record<EventSource, string> = {
  "counter-camera": "Counter camera",
  "kitchen-camera": "Kitchen camera",
  manual: "Manual entry",
};

export const EVENT_LABEL: Record<EventType, string> = {
  sold: "Sold",
  wasted: "Wasted",
  produced: "Produced",
  received: "Received",
};
