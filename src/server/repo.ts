import "server-only";
import { randomUUID } from "node:crypto";
import { asc, eq, gte, sql } from "drizzle-orm";
import type { AppState, CameraResult, EventResult, NewItemResult } from "@/lib/api-types";
import { signedQuantity } from "@/lib/inventory";
import { STORE_NAME } from "@/lib/mock-data";
import type { EventSource, EventType, Item, StockEvent } from "@/lib/types";
import { databaseUrlVar, getDb, schema, type Db } from "./db";
import { HttpError } from "./http";
import { buildDemoData } from "./seed";
import { CAMERA_EVENT_TYPES, type CameraBody } from "./validation";

/** All database reads and writes. Route handlers stay thin and call these. */

const { items, stockEvents, seenAlerts, settings } = schema;

type ItemRow = typeof items.$inferSelect;
type EventRow = typeof stockEvents.$inferSelect;

function toItem(r: ItemRow): Item {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    unit: r.unit,
    onHand: r.onHand,
    parLevel: r.parLevel,
    reorderPoint: r.reorderPoint,
    avgDailyUsage: r.avgDailyUsage,
    leadTimeDays: r.leadTimeDays,
    packSize: r.packSize,
    unitCost: r.unitCost,
    supplier: r.supplier,
    ...(r.isPrepared ? { isPrepared: true } : {}),
  };
}

function toEvent(r: EventRow): StockEvent {
  return {
    id: r.id,
    itemId: r.itemId,
    type: r.type,
    quantity: r.quantity,
    source: r.source,
    timestamp: r.occurredAt.toISOString(),
    ...(r.confidence !== null ? { confidence: r.confidence } : {}),
    ...(r.note ? { note: r.note } : {}),
  };
}

function eventValues(e: StockEvent) {
  return {
    id: e.id,
    itemId: e.itemId,
    type: e.type,
    quantity: e.quantity,
    source: e.source,
    occurredAt: new Date(e.timestamp),
    confidence: e.confidence ?? null,
    note: e.note ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Demo data                                                           */
/* ------------------------------------------------------------------ */

async function insertDemo(db: Db, now: Date, tz: number) {
  const demo = buildDemoData(now, tz);
  await db.insert(items).values(demo.items.map((i) => ({ ...i, isPrepared: !!i.isPrepared })));
  for (let i = 0; i < demo.events.length; i += 500) {
    await db.insert(stockEvents).values(demo.events.slice(i, i + 500).map(eventValues));
  }
}

/** Seeds the demo kitchen the first time the database is used. Safe to call on every request. */
async function ensureSeeded(db: Db, now: Date, tz: number) {
  const existing = await db.select({ id: settings.id }).from(settings).limit(1);
  if (existing.length) return;
  await db.transaction(async (tx) => {
    // The settings row doubles as a lock: only the request that creates it seeds.
    const created = await tx
      .insert(settings)
      .values({ id: 1, storeName: STORE_NAME, demoSeededAt: now })
      .onConflictDoNothing()
      .returning();
    if (created.length) await insertDemo(tx as unknown as Db, now, tz);
  });
}

/** Replaces all items and history with fresh demo data. Keeps the store name. */
export async function resetDemo(now: Date, tz: number): Promise<AppState> {
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.delete(stockEvents);
    await tx.delete(seenAlerts);
    await tx.delete(items);
    await tx
      .insert(settings)
      .values({ id: 1, storeName: STORE_NAME, demoSeededAt: now })
      .onConflictDoUpdate({ target: settings.id, set: { demoSeededAt: now } });
    await insertDemo(tx as unknown as Db, now, tz);
  });
  return getState(now, tz);
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

/** Everything the app needs: items, the last 8 days of events, read alerts, store name. */
export async function getState(now: Date, tz: number): Promise<AppState> {
  const db = await getDb();
  await ensureSeeded(db, now, tz);
  const since = new Date(now.getTime() - 8 * 24 * 60 * 60_000);
  const [itemRows, eventRows, seenRows, settingRows] = await Promise.all([
    db.select().from(items).orderBy(asc(items.name)),
    db.select().from(stockEvents).where(gte(stockEvents.occurredAt, since)).orderBy(asc(stockEvents.occurredAt)),
    db.select({ key: seenAlerts.key }).from(seenAlerts),
    db.select().from(settings).limit(1),
  ]);
  return {
    storeName: settingRows[0]?.storeName ?? STORE_NAME,
    items: itemRows.map(toItem),
    events: eventRows.map(toEvent),
    seenAlerts: seenRows.map((r) => r.key),
  };
}

/** Full export: every item and every event ever logged. */
export async function exportAll() {
  const db = await getDb();
  const [itemRows, eventRows, settingRows] = await Promise.all([
    db.select().from(items).orderBy(asc(items.name)),
    db.select().from(stockEvents).orderBy(asc(stockEvents.occurredAt)),
    db.select().from(settings).limit(1),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    storeName: settingRows[0]?.storeName ?? STORE_NAME,
    items: itemRows.map(toItem),
    events: eventRows.map(toEvent),
  };
}

/* ------------------------------------------------------------------ */
/* Writes                                                              */
/* ------------------------------------------------------------------ */

/**
 * Records one stock change and applies it to the item's on-hand quantity, atomically.
 * `strict` rejects waste larger than what's on hand (manual entries); camera
 * detections are recorded anyway and on-hand stops at 0.
 */
async function recordEvent(
  db: Db,
  input: { itemId: string; type: EventType; quantity: number; source: EventSource; at: Date; confidence?: number; note?: string },
  strict: boolean,
): Promise<EventResult> {
  const [current] = await db.select().from(items).where(eq(items.id, input.itemId)).for("update");
  if (!current) throw new HttpError(404, "That item doesn't exist.");
  if (strict && input.type === "wasted" && input.quantity > current.onHand) {
    throw new HttpError(409, `Only ${current.onHand} ${current.unit} on hand, so you can't waste more than that.`);
  }
  const delta = signedQuantity(input.type, input.quantity);
  const [updated] = await db
    .update(items)
    .set({ onHand: sql`round(greatest(0, ${items.onHand} + ${delta})::numeric, 3)::double precision` })
    .where(eq(items.id, input.itemId))
    .returning();
  const [event] = await db
    .insert(stockEvents)
    .values({
      id: randomUUID(),
      itemId: input.itemId,
      type: input.type,
      quantity: input.quantity,
      source: input.source,
      occurredAt: input.at,
      confidence: input.confidence ?? null,
      note: input.note?.trim() || null,
    })
    .returning();
  return { item: toItem(updated), event: toEvent(event) };
}

export async function logManualEvent(input: { itemId: string; type: EventType; quantity: number; note?: string }): Promise<EventResult> {
  const db = await getDb();
  return db.transaction((tx) =>
    recordEvent(tx as unknown as Db, { ...input, source: "manual", at: new Date() }, true),
  );
}

export async function ingestCameraDetections(body: CameraBody): Promise<CameraResult> {
  const db = await getDb();
  const allowed: readonly string[] = CAMERA_EVENT_TYPES[body.camera];
  const all = await db.select({ id: items.id, name: items.name }).from(items);
  const byName = new Map(all.map((i) => [i.name.toLowerCase(), i.id]));
  const ids = new Set(all.map((i) => i.id));
  const now = Date.now();

  // Validate everything first so a batch is all-or-nothing.
  const resolved = body.detections.map((d, i) => {
    const itemId = d.itemId && ids.has(d.itemId) ? d.itemId : d.itemName ? byName.get(d.itemName.toLowerCase()) : undefined;
    if (!itemId) throw new HttpError(422, `detections.${i}: unknown item "${d.itemId ?? d.itemName}".`);
    if (!allowed.includes(d.type)) {
      throw new HttpError(422, `detections.${i}: the ${body.camera} can't report "${d.type}" (allowed: ${allowed.join(", ")}).`);
    }
    const at = d.timestamp ? new Date(d.timestamp) : new Date(now);
    if (at.getTime() > now + 5 * 60_000) throw new HttpError(422, `detections.${i}: timestamp is in the future.`);
    return { ...d, itemId, at };
  });

  const events = await db.transaction(async (tx) => {
    const out: StockEvent[] = [];
    for (const d of resolved) {
      const { event } = await recordEvent(
        tx as unknown as Db,
        { itemId: d.itemId, type: d.type, quantity: d.quantity, source: body.camera, at: d.at, confidence: d.confidence, note: d.note },
        false,
      );
      out.push(event);
    }
    return out;
  });
  return { accepted: events.length, events };
}

export async function addItem(input: Omit<Item, "id" | "onHand">, initialQty: number): Promise<NewItemResult> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const clash = await tx
      .select({ id: items.id })
      .from(items)
      .where(sql`lower(${items.name}) = lower(${input.name})`)
      .limit(1);
    if (clash.length) throw new HttpError(409, `"${input.name}" already exists. Pick it from the list instead.`);

    const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "item";
    const isPrepared = input.category === "Prepared";
    const [row] = await tx
      .insert(items)
      .values({
        ...input,
        id: `${slug}-${randomUUID().slice(0, 6)}`,
        onHand: 0,
        isPrepared,
        leadTimeDays: isPrepared ? 0 : input.leadTimeDays,
        supplier: isPrepared ? "Made in kitchen" : input.supplier || "Not set",
      })
      .returning();
    if (initialQty <= 0) return { item: toItem(row) };
    const { item, event } = await recordEvent(
      tx as unknown as Db,
      { itemId: row.id, type: isPrepared ? "produced" : "received", quantity: initialQty, source: "manual", at: new Date(), note: "First entry" },
      true,
    );
    return { item, event };
  });
}

export async function updateItem(id: string, changes: Partial<Omit<Item, "id" | "onHand" | "unit" | "isPrepared">>): Promise<Item> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(items).where(eq(items.id, id)).for("update");
    if (!current) throw new HttpError(404, "That item doesn't exist.");
    const next = { ...toItem(current), ...changes };
    if (next.reorderPoint >= next.parLevel) throw new HttpError(400, "The reorder point should be lower than the par level.");
    if (changes.name && changes.name.toLowerCase() !== current.name.toLowerCase()) {
      const clash = await tx
        .select({ id: items.id })
        .from(items)
        .where(sql`lower(${items.name}) = lower(${changes.name})`)
        .limit(1);
      if (clash.length) throw new HttpError(409, `Another item is already called "${changes.name}".`);
    }
    if (current.isPrepared) {
      changes = { ...changes, leadTimeDays: 0 };
      delete changes.supplier;
    }
    const [row] = await tx.update(items).set(changes).where(eq(items.id, id)).returning();
    return toItem(row);
  });
}

export async function markAlertsSeen(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const db = await getDb();
  await db
    .insert(seenAlerts)
    .values(keys.map((key) => ({ key })))
    .onConflictDoNothing();
}

export async function setStoreName(storeName: string): Promise<string> {
  const db = await getDb();
  await db
    .insert(settings)
    .values({ id: 1, storeName })
    .onConflictDoUpdate({ target: settings.id, set: { storeName } });
  return storeName;
}

/** Cheap check that the database answers. */
export async function ping(): Promise<{ ok: true; driver: "postgres" | "pglite"; via?: string }> {
  const db = await getDb();
  await db.execute(sql`select 1`);
  const via = databaseUrlVar();
  return via ? { ok: true, driver: "postgres", via } : { ok: true, driver: "pglite" };
}
