"use client";

import { ChefHat, Copy, Printer, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fmtMoney, fmtNumber, fmtQty, PRIORITY_LABEL } from "@/lib/inventory";

/** Order lists always show cents so columns line up. */
const money = (n: number) => fmtMoney(n, { cents: true });
import { useInventory, type ItemRow } from "@/lib/store";
import { buttonPrimary, buttonSecondary, PriorityBadge } from "./ui";
import { useUI } from "./UIProvider";

interface Line {
  row: ItemRow;
  qty: number;
  cost: number;
}

interface SupplierGroup {
  supplier: string;
  lines: Line[];
  subtotal: number;
}

/**
 * Turns the current reorder alerts into an order list grouped by supplier.
 * Quantities start at the suggested amount and can be adjusted or left out.
 */
export function OrderListDialog({ onClose }: { onClose: () => void }) {
  const { rows, state } = useInventory();
  const { toast } = useUI();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const toBuy = useMemo(() => rows.filter((r) => r.status.priority !== "ok" && !r.item.isPrepared), [rows]);
  const toMake = rows.filter((r) => r.status.priority !== "ok" && r.item.isPrepared);

  const [included, setIncluded] = useState<Record<string, boolean>>(() => Object.fromEntries(toBuy.map((r) => [r.item.id, true])));
  const [qtys, setQtys] = useState<Record<string, string>>(() =>
    Object.fromEntries(toBuy.map((r) => [r.item.id, String(r.status.suggestedQty)])),
  );

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const qtyOf = (id: string) => {
    const n = Number(qtys[id]);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  // All suppliers with alerts, alphabetical; lines keep the most-urgent-first order.
  const groups: SupplierGroup[] = [...new Set(toBuy.map((r) => r.item.supplier))].sort().map((supplier) => {
    const lines = toBuy
      .filter((r) => r.item.supplier === supplier)
      .map((row) => {
        const qty = included[row.item.id] ? qtyOf(row.item.id) : 0;
        return { row, qty, cost: qty * row.item.unitCost };
      });
    return { supplier, lines, subtotal: lines.reduce((s, l) => s + l.cost, 0) };
  });
  const ordered = groups
    .map((g) => ({ ...g, lines: g.lines.filter((l) => l.qty > 0) }))
    .filter((g) => g.lines.length > 0);
  const total = ordered.reduce((s, g) => s + g.subtotal, 0);
  const lineCount = ordered.reduce((s, g) => s + g.lines.length, 0);

  const dateLabel = new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

  function asText(): string {
    const out = [`Order list: ${state.storeName}, ${dateLabel}`, ""];
    for (const g of ordered) {
      out.push(g.supplier);
      for (const l of g.lines) out.push(`- ${l.row.item.name}: ${fmtQty(l.qty, l.row.item.unit)} (${money(l.cost)})`);
      out.push(`Subtotal: ${money(g.subtotal)}`, "");
    }
    out.push(`Total: ${money(total)}`);
    if (toMake.length) {
      out.push("", "Make in kitchen");
      for (const r of toMake) out.push(`- ${r.item.name}: ${fmtQty(r.status.suggestedQty, r.item.unit)}`);
    }
    return out.join("\n");
  }

  async function copy() {
    const text = asText();
    try {
      await navigator.clipboard.writeText(text);
      toast("Order list copied");
      return;
    } catch {
      // Clipboard API blocked (permissions, embedded browsers): fall back below.
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    // Inside the modal dialog so it can take focus while the dialog is open.
    (ref.current ?? document.body).appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    toast(ok ? "Order list copied" : "Couldn't copy. Your browser blocked clipboard access.");
  }

  return (
    <>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={onClose}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto flex max-h-[min(88vh,900px)] w-[min(720px,calc(100vw-2rem))] flex-col rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px] [&:not([open])]:hidden"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold">
              Supplier order list
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">
              Built from the reorder alerts. Adjust quantities or untick items you don&apos;t need.
            </p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="-mr-2 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Close"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {groups.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">Nothing needs ordering right now.</p>
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((g) => (
                <section key={g.supplier} aria-label={g.supplier} className="rounded-xl border border-line">
                  <header className="flex items-baseline justify-between gap-3 border-b border-line bg-surface-2/50 px-4 py-2.5">
                    <h3 className="text-sm font-semibold text-ink">{g.supplier}</h3>
                    <span className="tabular text-[13px] text-ink-2">{money(g.subtotal)}</span>
                  </header>
                  <ul className="divide-y divide-line">
                    {g.lines.map(({ row, cost }) => {
                      const { item, status } = row;
                      const checked = !!included[item.id];
                      return (
                        <li key={item.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 ${checked ? "" : "opacity-55"}`}>
                          <label className="flex min-w-0 flex-1 items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => setIncluded((s) => ({ ...s, [item.id]: e.target.checked }))}
                              className="size-4 shrink-0 accent-[var(--accent)]"
                            />
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium text-ink">{item.name}</span>
                              <span className="block text-xs text-muted">
                                {fmtQty(item.onHand, item.unit)} on hand · packs of {fmtNumber(item.packSize, item.unit)}
                              </span>
                            </span>
                          </label>
                          <PriorityBadge priority={status.priority} size="sm" />
                          <label className="relative w-28">
                            <span className="sr-only">Quantity of {item.name}</span>
                            <input
                              inputMode="decimal"
                              value={qtys[item.id] ?? ""}
                              disabled={!checked}
                              onChange={(e) => setQtys((s) => ({ ...s, [item.id]: e.target.value }))}
                              className="tabular w-full rounded-lg border border-line bg-surface py-1.5 pr-11 pl-2.5 text-right text-[13px] text-ink focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none disabled:opacity-60"
                            />
                            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted">{item.unit}</span>
                          </label>
                          <span className="tabular w-20 text-right text-[13px] text-ink">{money(cost)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}

              {toMake.length > 0 && (
                <section aria-label="Make in kitchen" className="rounded-xl border border-dashed border-line px-4 py-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <ChefHat aria-hidden className="size-4 text-muted" />
                    Make in kitchen
                  </h3>
                  <ul className="mt-1.5 text-[13px] text-ink-2">
                    {toMake.map((r) => (
                      <li key={r.item.id}>
                        {r.item.name}: {fmtQty(r.status.suggestedQty, r.item.unit)} ({PRIORITY_LABEL[r.status.priority].toLowerCase()} priority)
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
          <p className="text-[13px] text-ink-2">
            {lineCount} {lineCount === 1 ? "item" : "items"} from {ordered.length} {ordered.length === 1 ? "supplier" : "suppliers"} ·{" "}
            <span className="tabular font-semibold text-ink">{money(total)}</span>
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={copy} disabled={lineCount === 0} className={`${buttonSecondary} disabled:opacity-50`}>
              <Copy aria-hidden className="size-4 text-muted" />
              Copy
            </button>
            <button type="button" onClick={() => window.print()} disabled={lineCount === 0} className={buttonPrimary}>
              <Printer aria-hidden className="size-4" />
              Print
            </button>
          </div>
        </div>
      </dialog>

      {/* Print-only version: globals.css hides everything else when printing. */}
      {createPortal(
        <div className="print-sheet">
          <h1>Order list</h1>
          <p className="meta">
            {state.storeName} · {dateLabel}
          </p>
          {ordered.map((g) => (
            <section key={g.supplier}>
              <h2>{g.supplier}</h2>
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="num">Quantity</th>
                    <th className="num">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {g.lines.map((l) => (
                    <tr key={l.row.item.id}>
                      <td>{l.row.item.name}</td>
                      <td className="num">{fmtQty(l.qty, l.row.item.unit)}</td>
                      <td className="num">{money(l.cost)}</td>
                    </tr>
                  ))}
                  <tr className="subtotal">
                    <td colSpan={2}>Subtotal</td>
                    <td className="num">{money(g.subtotal)}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          ))}
          <p className="total">Total: {money(total)}</p>
          {toMake.length > 0 && (
            <section>
              <h2>Make in kitchen</h2>
              <ul>
                {toMake.map((r) => (
                  <li key={r.item.id}>
                    {r.item.name}: {fmtQty(r.status.suggestedQty, r.item.unit)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
