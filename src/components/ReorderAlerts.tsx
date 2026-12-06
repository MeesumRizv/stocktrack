"use client";

import { CircleCheck, ClipboardList, PackageCheck } from "lucide-react";
import { fmtMoney, fmtQty } from "@/lib/inventory";
import type { ItemRow } from "@/lib/store";
import { buttonSecondary, Card, PriorityBadge, priorityBarClass } from "./ui";
import { useUI } from "./UIProvider";

export function ReorderAlerts({ rows, className }: { rows: ItemRow[]; className?: string }) {
  const { openItem, openLog, openOrderList } = useUI();
  const alerts = rows.filter((r) => r.status.priority !== "ok");
  const toBuy = alerts.filter((r) => !r.item.isPrepared);
  const orderTotal = toBuy.reduce((s, r) => s + r.status.suggestedQty * r.item.unitCost, 0);

  return (
    <Card
      id="alerts"
      title="Reorder alerts"
      subtitle={alerts.length ? `${alerts.length} items, most urgent first` : "Everything is stocked"}
      className={`scroll-mt-20 ${className ?? ""}`}
      actions={
        toBuy.length > 0 && (
          <button type="button" onClick={openOrderList} className={`${buttonSecondary} px-2.5 py-1.5 text-[13px]`}>
            <ClipboardList aria-hidden className="size-4 text-muted" />
            Order list
          </button>
        )
      }
    >
      {alerts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-12 text-center">
          <CircleCheck aria-hidden className="size-8 text-good" />
          <p className="text-sm font-medium text-ink">No items need ordering</p>
          <p className="text-[13px] text-muted">Alerts show up here when stock runs low.</p>
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-line border-t border-line">
          {alerts.map(({ item, status }) => (
            <li key={item.id} className="relative px-5 py-3.5">
              <span aria-hidden className={`absolute top-3.5 bottom-3.5 left-0 w-[3px] rounded-r ${priorityBarClass(status.priority)}`} />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openItem(item.id)}
                    className="max-w-full truncate text-left text-sm font-semibold text-ink hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {item.name}
                  </button>
                  <p className="mt-0.5 text-[13px] text-ink-2">{status.reason}</p>
                </div>
                <PriorityBadge priority={status.priority} size="sm" />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <p className="text-[13px] text-muted">
                  <span className="font-medium text-ink">
                    {item.isPrepared ? "Make" : "Order"} {fmtQty(status.suggestedQty, item.unit)}
                  </span>
                  {item.isPrepared ? " in the kitchen" : ` · ${fmtMoney(status.suggestedQty * item.unitCost)} · ${item.supplier}`}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openLog({ itemId: item.id, type: item.isPrepared ? "produced" : "received", quantity: status.suggestedQty })
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[13px] font-medium text-accent transition hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <PackageCheck aria-hidden className="size-3.5" />
                  {item.isPrepared ? "Log batch" : "Log delivery"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {toBuy.length > 0 && (
        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[13px]">
          <span className="text-ink-2">Suggested order total</span>
          <span className="tabular font-semibold text-ink">{fmtMoney(orderTotal, { cents: false })}</span>
        </div>
      )}
    </Card>
  );
}
