import type { Item, StockEvent } from "./types";

/** Shapes the API returns. Shared by the server routes and the browser client. */

export interface AppState {
  storeName: string;
  items: Item[];
  /** Events from the last 8 days, oldest first. */
  events: StockEvent[];
  /** Alert keys already seen in the notifications menu. */
  seenAlerts: string[];
}

export interface EventResult {
  event: StockEvent;
  item: Item;
}

export interface NewItemResult {
  item: Item;
  event?: StockEvent;
}

export interface CameraResult {
  accepted: number;
  events: StockEvent[];
}
