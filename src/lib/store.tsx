"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { buildWasteByItem, buildWeek } from "./analytics";
import { api, tzOffset } from "./api";
import type { AppState, EventResult, NewItemResult } from "./api-types";
import { getItemStatus, PRIORITY_ORDER, type ItemStatus } from "./inventory";
import type { DaySummary, EventType, Item, StockEvent, WasteByItem } from "./types";

/**
 * Client-side store. Data lives in the database behind /api; this keeps a copy in
 * memory, applies the server's answer after each change, and re-fetches every
 * 15 seconds (while the tab is visible) so camera detections show up live.
 * Components only use `useInventory()`.
 */

const POLL_MS = 15_000;

export interface LogEventInput {
  itemId: string;
  type: Extract<EventType, "received" | "wasted" | "produced">;
  quantity: number;
  note?: string;
}

export type NewItemInput = Omit<Item, "id" | "onHand">;

/** Fields that can be edited from the item panel. */
export type ItemSettings = Pick<
  Item,
  "name" | "category" | "parLevel" | "reorderPoint" | "avgDailyUsage" | "leadTimeDays" | "packSize" | "unitCost" | "supplier"
>;

type Action =
  | { type: "load"; state: AppState }
  | { type: "event"; item: Item; event?: StockEvent }
  | { type: "item"; item: Item }
  | { type: "seen"; keys: string[] }
  | { type: "storeName"; name: string };

function upsertItem(items: Item[], item: Item): Item[] {
  return items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item];
}

function reducer(state: AppState | null, action: Action): AppState | null {
  if (action.type === "load") return action.state;
  if (!state) return state;
  switch (action.type) {
    case "event": {
      const items = upsertItem(state.items, action.item);
      if (!action.event || state.events.some((e) => e.id === action.event!.id)) return { ...state, items };
      const events = [...state.events, action.event].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      return { ...state, items, events };
    }
    case "item":
      return { ...state, items: upsertItem(state.items, action.item) };
    case "seen": {
      const seen = new Set(state.seenAlerts);
      const fresh = action.keys.filter((k) => !seen.has(k));
      return fresh.length ? { ...state, seenAlerts: [...state.seenAlerts, ...fresh] } : state;
    }
    case "storeName":
      return { ...state, storeName: action.name };
  }
}

export interface ItemRow {
  item: Item;
  status: ItemStatus;
}

interface InventoryContextValue {
  state: AppState;
  /** Every item with its reorder status, most urgent first. */
  rows: ItemRow[];
  itemsById: Map<string, Item>;
  /** Used and wasted cost for the last 7 full days. */
  week: DaySummary[];
  /** Waste cost per item over the same 7 days. */
  wasteByItem: WasteByItem[];
  logEvent: (input: LogEventInput) => Promise<StockEvent>;
  addItem: (input: NewItemInput, initialQty: number) => Promise<Item>;
  updateItem: (id: string, changes: Partial<ItemSettings>) => Promise<Item>;
  markAlertsSeen: (keys: string[]) => void;
  setStoreName: (name: string) => Promise<void>;
  resetDemo: () => Promise<void>;
}

interface LoadStatus {
  status: "loading" | "ready" | "error";
  error: string | null;
  retry: () => void;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);
const LoadContext = createContext<LoadStatus>({ status: "loading", error: null, retry: () => {} });

function InventoryStore({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Bumped on every change we make, so a poll that started before it doesn't overwrite it.
  const writeVersion = useRef(0);

  const fetchState = useCallback(async () => {
    const startedAt = writeVersion.current;
    const next = await api<AppState>(`/api/state?tz=${tzOffset()}`);
    if (writeVersion.current === startedAt) dispatch({ type: "load", state: next });
  }, []);

  const load = useCallback(() => {
    setLoadError(null);
    fetchState().catch((err: Error) => setLoadError(err.message));
  }, [fetchState]);

  // First load, then poll while the tab is visible.
  useEffect(() => {
    let cancelled = false;
    fetchState().catch((err: Error) => {
      if (!cancelled) setLoadError(err.message);
    });
    const tick = () => {
      if (document.visibilityState === "visible") fetchState().catch(() => {});
    };
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [fetchState]);

  const write = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    writeVersion.current += 1;
    return fn();
  }, []);

  const derived = useMemo(() => {
    if (!state) return null;
    const rows = state.items
      .map((item) => ({ item, status: getItemStatus(item) }))
      .sort(
        (a, b) =>
          PRIORITY_ORDER[a.status.priority] - PRIORITY_ORDER[b.status.priority] ||
          a.status.daysLeft - b.status.daysLeft ||
          a.item.name.localeCompare(b.item.name),
      );
    const itemsById = new Map(state.items.map((i) => [i.id, i]));
    const now = new Date();
    return {
      rows,
      itemsById,
      week: buildWeek(state.events, itemsById, now),
      wasteByItem: buildWasteByItem(state.events, itemsById, now),
    };
  }, [state]);

  const value = useMemo<InventoryContextValue | null>(() => {
    if (!state || !derived) return null;
    return {
      state,
      ...derived,
      logEvent: (input) =>
        write(async () => {
          const res = await api<EventResult>("/api/events", { body: input });
          dispatch({ type: "event", item: res.item, event: res.event });
          return res.event;
        }),
      addItem: (input, initialQty) =>
        write(async () => {
          const res = await api<NewItemResult>("/api/items", { body: { item: input, initialQty } });
          dispatch({ type: "event", item: res.item, event: res.event });
          return res.item;
        }),
      updateItem: (id, changes) =>
        write(async () => {
          const res = await api<{ item: Item }>(`/api/items/${encodeURIComponent(id)}`, { method: "PATCH", body: changes });
          dispatch({ type: "item", item: res.item });
          return res.item;
        }),
      markAlertsSeen: (keys) => {
        const fresh = keys.filter((k) => !state.seenAlerts.includes(k));
        if (!fresh.length) return;
        // Optimistic: read state isn't worth making the user wait for.
        dispatch({ type: "seen", keys: fresh });
        void write(() => api("/api/alerts/seen", { body: { keys: fresh } })).catch((err) =>
          console.warn("Couldn't save read alerts:", err),
        );
      },
      setStoreName: (name) =>
        write(async () => {
          const res = await api<{ storeName: string }>("/api/settings", { method: "PATCH", body: { storeName: name } });
          dispatch({ type: "storeName", name: res.storeName });
        }),
      resetDemo: () =>
        write(async () => {
          const next = await api<AppState>("/api/demo/reset", { body: { tz: tzOffset() } });
          dispatch({ type: "load", state: next });
        }),
    };
  }, [state, derived, write]);

  const loadStatus = useMemo<LoadStatus>(
    () => ({ status: state ? "ready" : loadError ? "error" : "loading", error: loadError, retry: load }),
    [state, loadError, load],
  );

  return (
    <LoadContext.Provider value={loadStatus}>
      <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
    </LoadContext.Provider>
  );
}

const subscribeNoop = () => () => {};

/** True in the browser, false during server rendering. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

/**
 * Data is fetched in the browser, so during server rendering the context is null.
 * The provider always renders its children (Next.js needs every page segment
 * rendered); `<StoreReady>` shows a fallback until the data has loaded.
 */
export function InventoryProvider({ children }: { children: ReactNode }) {
  const isClient = useIsClient();
  if (!isClient) return <InventoryContext.Provider value={null}>{children}</InventoryContext.Provider>;
  return <InventoryStore>{children}</InventoryStore>;
}

/** Renders `children` once data has loaded, `fallback` before that, and an error with a retry if loading failed. */
export function StoreReady({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const ctx = useContext(InventoryContext);
  const { status, error, retry } = useContext(LoadContext);
  if (ctx) return <>{children}</>;
  if (status === "error") {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-md rounded-xl border border-line bg-surface px-6 py-8 text-center">
        <p className="text-sm font-semibold text-ink">Couldn&apos;t load your stock data</p>
        <p className="mt-1 text-[13px] text-muted">{error}</p>
        <button
          type="button"
          onClick={retry}
          className="mt-4 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-accent-ink hover:brightness-110"
        >
          Try again
        </button>
      </div>
    );
  }
  return <>{fallback}</>;
}

/** The store, or null while it hasn't loaded yet. */
export function useInventoryMaybe(): InventoryContextValue | null {
  return useContext(InventoryContext);
}

/** The store. Only use inside `<StoreReady>`. */
export function useInventory(): InventoryContextValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used inside <StoreReady>");
  return ctx;
}
