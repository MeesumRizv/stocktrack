"use client";

import { CircleCheck } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { alertKey, getItemStatus } from "@/lib/inventory";
import { useInventoryMaybe } from "@/lib/store";
import { ItemDrawer } from "./ItemDrawer";
import { LogStockDialog, type LogPreset } from "./LogStockDialog";
import { OrderListDialog } from "./OrderListDialog";

/**
 * App-wide UI: the log-stock dialog, the item panel, the order list and toasts.
 * Any component can open them with `useUI()`.
 */

interface UIContextValue {
  openLog: (preset?: LogPreset) => void;
  openItem: (itemId: string) => void;
  openOrderList: () => void;
  toast: (message: string) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const inventory = useInventoryMaybe();
  const itemsById = inventory?.itemsById;
  const markAlertsSeen = inventory?.markAlertsSeen;
  const [logPreset, setLogPreset] = useState<LogPreset | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [orderListOpen, setOrderListOpen] = useState(false);
  const [toastState, setToastState] = useState<{ id: number; message: string } | null>(null);

  const toast = useCallback((message: string) => setToastState({ id: Date.now(), message }), []);

  useEffect(() => {
    if (!toastState) return;
    const t = window.setTimeout(() => setToastState(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastState]);

  const value = useMemo<UIContextValue>(
    () => ({
      openLog: (preset = {}) => setLogPreset(preset),
      openItem: (id) => {
        setItemId(id);
        // Opening an item counts as seeing its alert.
        const item = itemsById?.get(id);
        if (item && markAlertsSeen) {
          const { priority } = getItemStatus(item);
          if (priority !== "ok") markAlertsSeen([alertKey(id, priority)]);
        }
      },
      openOrderList: () => setOrderListOpen(true),
      toast,
    }),
    [itemsById, markAlertsSeen, toast],
  );

  return (
    <UIContext.Provider value={value}>
      {children}

      {itemId && itemsById?.has(itemId) && <ItemDrawer key={itemId} itemId={itemId} onClose={() => setItemId(null)} />}

      {orderListOpen && inventory && <OrderListDialog onClose={() => setOrderListOpen(false)} />}

      {logPreset && inventory && (
        <LogStockDialog
          preset={logPreset}
          onClose={() => setLogPreset(null)}
          onDone={(message) => {
            setLogPreset(null);
            toast(message);
          }}
        />
      )}

      {toastState && <Toast key={toastState.id} message={toastState.message} />}
    </UIContext.Provider>
  );
}

export function useUI(): UIContextValue {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside <UIProvider>");
  return ctx;
}

/**
 * Rendered as a popover so it sits in the browser's top layer, above any open
 * modal dialog (a plain fixed element would be hidden behind the dialog backdrop).
 */
function Toast({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && typeof el.showPopover === "function") el.showPopover();
  }, []);
  return (
    <div
      ref={ref}
      popover="manual"
      role="status"
      className="animate-toast fixed inset-auto right-4 bottom-4 m-0 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg border-0 bg-ink px-4 py-3 text-sm font-medium text-surface shadow-lg print:hidden"
    >
      <CircleCheck aria-hidden className="size-4 shrink-0 text-good" />
      {message}
    </div>
  );
}
