"use client";

import { Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { fmtDays, fmtNumber, fmtQty } from "@/lib/inventory";
import { CATEGORIES, type Category } from "@/lib/types";
import type { ItemRow } from "@/lib/store";
import { Card, inputClass, PriorityBadge, priorityBarClass, SegmentedControl } from "./ui";
import { useUI } from "./UIProvider";

type View = "all" | "attention";

export function StockTable({
  rows,
  className,
  title = "Stock levels",
  extraActions,
}: {
  rows: ItemRow[];
  className?: string;
  title?: string;
  extraActions?: ReactNode;
}) {
  const { openItem } = useUI();
  const [view, setView] = useState<View>("all");
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");

  const attentionCount = rows.filter((r) => r.status.priority !== "ok").length;
  const usedCategories = useMemo(() => CATEGORIES.filter((c) => rows.some((r) => r.item.category === c)), [rows]);

  const visible = rows.filter(({ item, status }) => {
    if (view === "attention" && status.priority === "ok") return false;
    if (category !== "all" && item.category !== category) return false;
    if (query && !item.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <Card
      title={title}
      subtitle="Click an item for details. Bar shows stock against par; the tick marks the reorder point"
      className={className}
      actions={
        <>
          {extraActions}
          <SegmentedControl<View>
            label="Show items"
            value={view}
            onChange={setView}
            options={[
              { value: "all", label: `All ${rows.length}` },
              { value: "attention", label: `Needs attention ${attentionCount}` },
            ]}
          />
        </>
      }
    >
      <div className="flex flex-wrap gap-2 px-5 pb-3">
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">Search items</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items"
            className={`${inputClass} py-1.5 pl-9`}
          />
        </label>
        <label>
          <span className="sr-only">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as Category | "all")}
            className={`${inputClass} w-auto py-1.5`}
          >
            <option value="all">All categories</option>
            {usedCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs font-medium text-muted">
              <th scope="col" className="px-5 py-2.5 font-medium">Item</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">On hand</th>
              <th scope="col" className="w-[28%] px-3 py-2.5 font-medium">Level vs par</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium" title="Days of stock left at the average usage rate">
                Days left
              </th>
              <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {visible.map(({ item, status }) => {
              const pct = item.parLevel > 0 ? Math.min(1, item.onHand / item.parLevel) : 0;
              const tick = item.parLevel > 0 ? Math.min(1, item.reorderPoint / item.parLevel) : 0;
              return (
                <tr key={item.id} onClick={() => openItem(item.id)} className="cursor-pointer transition-colors hover:bg-surface-2/60">
                  <td className="px-5 py-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openItem(item.id);
                      }}
                      className="text-left font-medium text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      {item.name}
                    </button>
                    <div className="text-xs text-muted">
                      {item.category} · {item.supplier}
                    </div>
                  </td>
                  <td className="tabular px-3 py-2.5 text-right whitespace-nowrap text-ink">{fmtQty(item.onHand, item.unit)}</td>
                  <td className="px-3 py-2.5">
                    <div
                      role="meter"
                      aria-label={`${item.name} stock level`}
                      aria-valuemin={0}
                      aria-valuemax={item.parLevel}
                      aria-valuenow={item.onHand}
                      aria-valuetext={`${fmtQty(item.onHand, item.unit)} of ${fmtQty(item.parLevel, item.unit)} par`}
                      title={`${fmtQty(item.onHand, item.unit)} of ${fmtQty(item.parLevel, item.unit)} par · reorder at ${fmtNumber(item.reorderPoint, item.unit)}`}
                      className="relative h-2 rounded-full bg-surface-2"
                    >
                      <div
                        className={`h-full rounded-full ${priorityBarClass(status.priority)}`}
                        style={{ width: `${Math.max(pct * 100, item.onHand > 0 ? 2 : 0)}%` }}
                      />
                      <div aria-hidden className="absolute -top-1 -bottom-1 w-px bg-ink-2" style={{ left: `${tick * 100}%` }} />
                    </div>
                  </td>
                  <td className="tabular px-3 py-2.5 text-right text-ink-2">{fmtDays(status.daysLeft)}</td>
                  <td className="px-5 py-2.5">
                    <PriorityBadge priority={status.priority} size="sm" />
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-[13px] text-muted">
                  No items match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
