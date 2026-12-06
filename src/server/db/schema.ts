import { boolean, doublePrecision, index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { Category, Unit } from "@/lib/types";

/**
 * Database schema (Postgres). Quantities and costs are double precision: fine for
 * a kitchen's scale, and values come back as plain JSON numbers.
 * After changing this file run `npm run db:generate` to create a migration.
 */

export const eventType = pgEnum("event_type", ["sold", "wasted", "produced", "received"]);
export const eventSource = pgEnum("event_source", ["counter-camera", "kitchen-camera", "manual"]);

export const items = pgTable("items", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").$type<Category>().notNull(),
  unit: text("unit").$type<Unit>().notNull(),
  onHand: doublePrecision("on_hand").notNull().default(0),
  parLevel: doublePrecision("par_level").notNull(),
  reorderPoint: doublePrecision("reorder_point").notNull(),
  avgDailyUsage: doublePrecision("avg_daily_usage").notNull().default(0),
  leadTimeDays: integer("lead_time_days").notNull().default(0),
  packSize: doublePrecision("pack_size").notNull().default(1),
  unitCost: doublePrecision("unit_cost").notNull().default(0),
  supplier: text("supplier").notNull(),
  isPrepared: boolean("is_prepared").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stockEvents = pgTable(
  "stock_events",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    type: eventType("type").notNull(),
    quantity: doublePrecision("quantity").notNull(),
    source: eventSource("source").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    confidence: doublePrecision("confidence"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stock_events_occurred_at_idx").on(t.occurredAt), index("stock_events_item_id_idx").on(t.itemId)],
);

/** Alerts the user has seen, by `alertKey` (item id + priority). */
export const seenAlerts = pgTable("seen_alerts", {
  key: text("key").primaryKey(),
  seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Single-row table (id = 1) for store-wide settings. */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  storeName: text("store_name").notNull(),
  demoSeededAt: timestamp("demo_seeded_at", { withTimezone: true }),
});
