/**
 * Core data model.
 *
 * Designed so the future AI cameras plug straight in: every change to stock is a
 * StockEvent with a `source`. The counter camera emits "sold" / "wasted" events,
 * the kitchen camera emits "produced" events, and people add "received" (and
 * occasionally "wasted" / "produced") events by hand. Item `onHand` is the
 * running result of those events.
 */

export type Category =
  | "Protein"
  | "Produce"
  | "Dairy"
  | "Frozen"
  | "Sauces"
  | "Prepared"
  | "Dry goods"
  | "Beverages"
  | "Packaging";

export const CATEGORIES: Category[] = [
  "Protein",
  "Produce",
  "Dairy",
  "Frozen",
  "Sauces",
  "Prepared",
  "Dry goods",
  "Beverages",
  "Packaging",
];

export type Unit = "pcs" | "kg" | "L" | "box" | "bag";

export const UNITS: Unit[] = ["pcs", "kg", "L", "box", "bag"];

export interface Item {
  id: string;
  name: string;
  category: Category;
  unit: Unit;
  /** Current quantity in stock. */
  onHand: number;
  /** The level you want to be back at after an order arrives. */
  parLevel: number;
  /** At or below this, the item needs ordering (or making). */
  reorderPoint: number;
  /** Average used per day (sold + wasted). 0 = not enough history yet. */
  avgDailyUsage: number;
  /** Days from placing an order to it arriving. 0 for items made in-house. */
  leadTimeDays: number;
  /** Order in multiples of this (case size, bag size, batch size). */
  packSize: number;
  /** Cost per unit, in dollars. */
  unitCost: number;
  supplier: string;
  /** True for things the kitchen makes (e.g. coleslaw), not things you buy. */
  isPrepared?: boolean;
}

export type EventType = "sold" | "wasted" | "produced" | "received";

export type EventSource = "counter-camera" | "kitchen-camera" | "manual";

export interface StockEvent {
  id: string;
  itemId: string;
  type: EventType;
  /** Always positive. Direction comes from `type`. */
  quantity: number;
  source: EventSource;
  /** ISO 8601 UTC timestamp, e.g. "2026-12-06T21:05:00.000Z". Shown in the viewer's local time. */
  timestamp: string;
  /** Camera model confidence, 0-1. Only for camera events. */
  confidence?: number;
  note?: string;
}

export interface DaySummary {
  /** "2026-12-05" */
  date: string;
  usedCost: number;
  wastedCost: number;
}

export interface WasteByItem {
  /** Item id, or "other". */
  itemId: string;
  cost: number;
}

export type Priority = "urgent" | "high" | "medium" | "ok";
