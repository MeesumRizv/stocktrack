import "server-only";
import { randomUUID } from "node:crypto";
import { localTime, minutesSinceLocalMidnight } from "@/lib/dates";
import { MOCK_ITEMS, MOCK_TODAY_EVENTS, MOCK_WASTE_RATE } from "@/lib/mock-data";
import type { EventSource, EventType, Item, StockEvent } from "@/lib/types";

/**
 * Builds the demo kitchen: the items, 7 days of generated history (so the waste
 * chart and activity feed have real events behind them) and today's activity.
 * Times are placed in the viewer's time zone so "lunch rush" lands at lunch.
 * The history is deterministic (seeded random), so every reset looks the same.
 */

/** Items whose sales the counter camera sees directly. Ingredients like cabbage come later via recipes. */
const SOLD_AT_COUNTER = new Set([
  "beef-patty",
  "chicken-breast",
  "chicken-wings",
  "burger-buns",
  "fries",
  "cheddar",
  "lettuce",
  "tomatoes",
  "onions",
  "coleslaw",
]);

/** Busier at the weekend. Index = day of week, Sunday first. */
const DAY_FACTOR = [1.15, 0.85, 0.85, 0.9, 1.0, 1.2, 1.3];

/** Service periods: share of the day's sales and when they're logged. */
const SERVICES = [
  { share: 0.45, hour: 12, minute: 40 },
  { share: 0.15, hour: 15, minute: 30 },
  { share: 0.4, hour: 19, minute: 5 },
];

const WASTE_NOTES: Record<string, string[]> = {
  fries: ["Held past 7 minutes", "Dropped basket"],
  "beef-patty": ["Overcooked on grill", "Dropped on floor"],
  lettuce: ["Wilted leaves trimmed", "Brown edges"],
  "burger-buns": ["Stale", "Squashed in delivery"],
  coleslaw: ["Past 4-hour hold time", "Batch discarded at close"],
  "chicken-wings": ["Undercooked, re-fried and binned", "Held too long"],
  tomatoes: ["Soft, binned", "Bruised"],
  "chicken-breast": ["Dropped on floor", "Overcooked"],
  cheddar: ["Torn slices"],
};

/** Deterministic PRNG (mulberry32) so the demo history is the same every reset. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundQty(item: Item, qty: number): number {
  return item.unit === "pcs" || item.unit === "box" || item.unit === "bag" ? Math.max(1, Math.round(qty)) : Math.round(qty * 10) / 10;
}

export interface DemoData {
  items: Item[];
  events: StockEvent[];
}

export function buildDemoData(now: Date, tzOffsetMinutes: number): DemoData {
  const rand = rng(20261206);
  const events: StockEvent[] = [];
  const at = (daysAgo: number, hour: number, minute: number) => localTime(now, tzOffsetMinutes, daysAgo, hour, minute);
  const push = (
    itemId: string,
    type: EventType,
    quantity: number,
    source: EventSource,
    when: Date,
    extra: { confidence?: number; note?: string } = {},
  ) => {
    if (quantity <= 0) return;
    events.push({ id: randomUUID(), itemId, type, quantity, source, timestamp: when.toISOString(), ...extra });
  };
  const confidence = () => Math.round((0.84 + rand() * 0.14) * 100) / 100;

  // --- The last 7 full days ---
  for (let daysAgo = 7; daysAgo >= 1; daysAgo--) {
    const noon = at(daysAgo, 12, 0);
    const weekday = new Date(noon.getTime() - tzOffsetMinutes * 60_000).getUTCDay();
    const factor = DAY_FACTOR[weekday];

    for (const item of MOCK_ITEMS) {
      // Deliveries: roughly every few days, sized to cover the gap, in whole packs.
      if (!item.isPrepared && item.avgDailyUsage > 0) {
        const every = Math.max(1, Math.round(item.parLevel / item.avgDailyUsage / 2));
        if (daysAgo % every === 0) {
          const qty = Math.ceil((item.avgDailyUsage * every) / item.packSize) * item.packSize;
          push(item.id, "received", qty, "manual", at(daysAgo, 7, 30 + Math.floor(rand() * 40)), {
            note: `Invoice #${10400 + Math.floor(rand() * 500)}`,
          });
        }
      }

      if (item.isPrepared) {
        // Coleslaw batches seen by the kitchen camera.
        push(item.id, "produced", 4, "kitchen-camera", at(daysAgo, 10, 10 + Math.floor(rand() * 15)), { confidence: confidence() });
        push(item.id, "produced", 2, "kitchen-camera", at(daysAgo, 16, Math.floor(rand() * 30)), { confidence: confidence() });
      }

      if (!SOLD_AT_COUNTER.has(item.id)) continue;

      const usage = item.avgDailyUsage * factor * (0.92 + rand() * 0.16);
      const waste = usage * (MOCK_WASTE_RATE[item.id] ?? 0) * (0.6 + rand() * 0.8);
      const sold = usage - waste;

      for (const s of SERVICES) {
        push(item.id, "sold", roundQty(item, sold * s.share), "counter-camera", at(daysAgo, s.hour, s.minute + Math.floor(rand() * 20)), {
          confidence: confidence(),
        });
      }

      if (waste > 0) {
        const notes = WASTE_NOTES[item.id] ?? ["Discarded"];
        const atCounter = item.id === "fries" || item.id === "burger-buns";
        push(
          item.id,
          "wasted",
          roundQty(item, waste),
          atCounter ? "counter-camera" : "kitchen-camera",
          at(daysAgo, rand() < 0.5 ? 14 : 21, 10 + Math.floor(rand() * 40)),
          { confidence: confidence(), note: notes[Math.floor(rand() * notes.length)] },
        );
      }
    }
  }

  // --- Today so far ---
  // Early in the day there isn't room for ~5 h of activity, so squeeze it into the time since midnight.
  const sinceMidnight = minutesSinceLocalMidnight(now, tzOffsetMinutes);
  const span = Math.max(...MOCK_TODAY_EVENTS.map((e) => e.minutesAgo));
  const scale = Math.min(1, Math.max(0, sinceMidnight - 1) / span);
  for (const { minutesAgo, id: _id, ...rest } of MOCK_TODAY_EVENTS) {
    void _id;
    events.push({
      ...rest,
      id: randomUUID(),
      timestamp: new Date(now.getTime() - Math.round(minutesAgo * scale * 60_000)).toISOString(),
    });
  }

  events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return { items: MOCK_ITEMS.map((i) => ({ ...i, isPrepared: !!i.isPrepared })), events };
}
