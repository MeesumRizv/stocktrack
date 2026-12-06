"use client";

import { ClipboardList, Plus } from "lucide-react";
import { PRIORITY_LABEL } from "@/lib/inventory";
import { useInventory } from "@/lib/store";
import type { Priority } from "@/lib/types";
import { StockTable } from "../StockTable";
import { buttonSecondary, PriorityBadge } from "../ui";
import { useUI } from "../UIProvider";

const PRIORITIES: Priority[] = ["urgent", "high", "medium", "ok"];

export function InventoryPage() {
  const { rows } = useInventory();
  const { openLog, openOrderList } = useUI();
  const hasOrders = rows.some((r) => r.status.priority !== "ok" && !r.item.isPrepared);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {PRIORITIES.map((p) => {
          const count = rows.filter((r) => r.status.priority === p).length;
          return (
            <div key={p} className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3">
              <PriorityBadge priority={p} size="sm" />
              <span className="tabular text-xl font-semibold text-ink" aria-label={`${count} ${PRIORITY_LABEL[p]}`}>
                {count}
              </span>
            </div>
          );
        })}
      </div>

      <StockTable
        rows={rows}
        title="All items"
        extraActions={
          <>
            {hasOrders && (
              <button type="button" onClick={openOrderList} className={`${buttonSecondary} px-2.5 py-1.5 text-[13px]`}>
                <ClipboardList aria-hidden className="size-4 text-muted" />
                Order list
              </button>
            )}
            <button
              type="button"
              onClick={() => openLog({ itemId: "__new", type: "received" })}
              className={`${buttonSecondary} px-2.5 py-1.5 text-[13px]`}
            >
              <Plus aria-hidden className="size-4 text-muted" />
              Add item
            </button>
          </>
        }
      />
    </div>
  );
}
