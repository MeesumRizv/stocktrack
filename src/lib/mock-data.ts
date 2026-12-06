import type { Item, StockEvent } from "./types";

/**
 * Demo data for one fast-food store. The server seeds the database from this
 * (see `src/server/seed.ts`); nothing in the browser reads it directly.
 */

export const STORE_NAME = "Demo Store";

export const MOCK_ITEMS: Item[] = [
  { id: "beef-patty", name: "Beef patties", category: "Protein", unit: "pcs", onHand: 140, parLevel: 600, reorderPoint: 250, avgDailyUsage: 210, leadTimeDays: 1, packSize: 100, unitCost: 1.1, supplier: "Northside Meats" },
  { id: "chicken-breast", name: "Chicken breast fillets", category: "Protein", unit: "kg", onHand: 26, parLevel: 40, reorderPoint: 15, avgDailyUsage: 9, leadTimeDays: 2, packSize: 5, unitCost: 9.5, supplier: "Northside Meats" },
  { id: "chicken-wings", name: "Chicken wings", category: "Protein", unit: "kg", onHand: 26, parLevel: 30, reorderPoint: 10, avgDailyUsage: 5, leadTimeDays: 2, packSize: 5, unitCost: 7.8, supplier: "Northside Meats" },
  { id: "burger-buns", name: "Burger buns", category: "Dry goods", unit: "pcs", onHand: 380, parLevel: 700, reorderPoint: 300, avgDailyUsage: 230, leadTimeDays: 1, packSize: 48, unitCost: 0.35, supplier: "Bakehouse Co." },
  { id: "fries", name: "Frozen fries", category: "Frozen", unit: "kg", onHand: 68, parLevel: 150, reorderPoint: 70, avgDailyUsage: 30, leadTimeDays: 2, packSize: 10, unitCost: 2.4, supplier: "Metro Foodservice" },
  { id: "cheddar", name: "Cheddar slices", category: "Dairy", unit: "pcs", onHand: 900, parLevel: 1200, reorderPoint: 400, avgDailyUsage: 180, leadTimeDays: 2, packSize: 200, unitCost: 0.12, supplier: "Valley Dairy" },
  { id: "lettuce", name: "Iceberg lettuce", category: "Produce", unit: "kg", onHand: 9, parLevel: 14, reorderPoint: 6, avgDailyUsage: 4.5, leadTimeDays: 1, packSize: 2, unitCost: 3.2, supplier: "Fresh Fields Produce" },
  { id: "tomatoes", name: "Tomatoes", category: "Produce", unit: "kg", onHand: 3.5, parLevel: 12, reorderPoint: 5, avgDailyUsage: 4, leadTimeDays: 1, packSize: 2, unitCost: 3.9, supplier: "Fresh Fields Produce" },
  { id: "onions", name: "Onions", category: "Produce", unit: "kg", onHand: 14, parLevel: 15, reorderPoint: 5, avgDailyUsage: 2.5, leadTimeDays: 2, packSize: 5, unitCost: 1.6, supplier: "Fresh Fields Produce" },
  { id: "cabbage", name: "Cabbage", category: "Produce", unit: "kg", onHand: 13, parLevel: 20, reorderPoint: 8, avgDailyUsage: 3, leadTimeDays: 2, packSize: 5, unitCost: 1.3, supplier: "Fresh Fields Produce" },
  { id: "carrots", name: "Carrots", category: "Produce", unit: "kg", onHand: 6, parLevel: 10, reorderPoint: 3, avgDailyUsage: 1.2, leadTimeDays: 2, packSize: 5, unitCost: 1.4, supplier: "Fresh Fields Produce" },
  { id: "mayo", name: "Mayonnaise", category: "Sauces", unit: "L", onHand: 7, parLevel: 15, reorderPoint: 6, avgDailyUsage: 1.8, leadTimeDays: 3, packSize: 4, unitCost: 6.5, supplier: "Metro Foodservice" },
  { id: "ketchup", name: "Ketchup", category: "Sauces", unit: "L", onHand: 12, parLevel: 15, reorderPoint: 5, avgDailyUsage: 1.5, leadTimeDays: 3, packSize: 4, unitCost: 4.2, supplier: "Metro Foodservice" },
  { id: "coleslaw", name: "Coleslaw", category: "Prepared", unit: "kg", onHand: 1.8, parLevel: 6, reorderPoint: 2, avgDailyUsage: 3.5, leadTimeDays: 0, packSize: 2, unitCost: 2.9, supplier: "Made in kitchen", isPrepared: true },
  { id: "fryer-oil", name: "Fryer oil", category: "Dry goods", unit: "L", onHand: 48, parLevel: 80, reorderPoint: 30, avgDailyUsage: 8, leadTimeDays: 3, packSize: 20, unitCost: 2.8, supplier: "Metro Foodservice" },
  { id: "cola-syrup", name: "Cola syrup (bag-in-box)", category: "Beverages", unit: "box", onHand: 4, parLevel: 6, reorderPoint: 2, avgDailyUsage: 0.6, leadTimeDays: 4, packSize: 1, unitCost: 92, supplier: "Metro Foodservice" },
  { id: "paper-cups", name: "Paper cups (16 oz)", category: "Packaging", unit: "pcs", onHand: 2400, parLevel: 3000, reorderPoint: 1000, avgDailyUsage: 320, leadTimeDays: 5, packSize: 1000, unitCost: 0.08, supplier: "PackRight Supply" },
  { id: "takeaway-boxes", name: "Burger boxes", category: "Packaging", unit: "pcs", onHand: 1600, parLevel: 2000, reorderPoint: 500, avgDailyUsage: 260, leadTimeDays: 4, packSize: 250, unitCost: 0.22, supplier: "PackRight Supply" },
];

export type MockEvent = Omit<StockEvent, "timestamp"> & { minutesAgo: number };

/** Today's events so far, oldest first. Item `onHand` above already includes them. */
export const MOCK_TODAY_EVENTS: MockEvent[] = [
  { id: "e01", itemId: "burger-buns", type: "received", quantity: 240, source: "manual", minutesAgo: 290, note: "Morning bakery delivery" },
  { id: "e02", itemId: "coleslaw", type: "produced", quantity: 4, source: "kitchen-camera", minutesAgo: 255, confidence: 0.95 },
  { id: "e03", itemId: "beef-patty", type: "sold", quantity: 38, source: "counter-camera", minutesAgo: 180, confidence: 0.97 },
  { id: "e04", itemId: "fries", type: "wasted", quantity: 1.2, source: "counter-camera", minutesAgo: 163, confidence: 0.88, note: "Held past 7 minutes" },
  { id: "e05", itemId: "coleslaw", type: "produced", quantity: 2, source: "kitchen-camera", minutesAgo: 140, confidence: 0.93 },
  { id: "e06", itemId: "beef-patty", type: "sold", quantity: 64, source: "counter-camera", minutesAgo: 120, confidence: 0.96 },
  { id: "e07", itemId: "fries", type: "sold", quantity: 11.5, source: "counter-camera", minutesAgo: 119, confidence: 0.91 },
  { id: "e08", itemId: "lettuce", type: "wasted", quantity: 0.4, source: "kitchen-camera", minutesAgo: 95, confidence: 0.84, note: "Wilted leaves trimmed" },
  { id: "e09", itemId: "coleslaw", type: "sold", quantity: 3.1, source: "counter-camera", minutesAgo: 70, confidence: 0.9 },
  { id: "e10", itemId: "beef-patty", type: "wasted", quantity: 6, source: "kitchen-camera", minutesAgo: 50, confidence: 0.92, note: "Overcooked on grill" },
  { id: "e11", itemId: "cheddar", type: "received", quantity: 400, source: "manual", minutesAgo: 25, note: "Weekly dairy order" },
  { id: "e12", itemId: "chicken-breast", type: "sold", quantity: 4.2, source: "counter-camera", minutesAgo: 8, confidence: 0.94 },
];

/** Share of daily usage that gets thrown away, per item, for the generated history. */
export const MOCK_WASTE_RATE: Record<string, number> = {
  fries: 0.035,
  "beef-patty": 0.02,
  lettuce: 0.06,
  "burger-buns": 0.015,
  coleslaw: 0.06,
  "chicken-wings": 0.03,
  tomatoes: 0.04,
  "chicken-breast": 0.015,
  cheddar: 0.01,
};
