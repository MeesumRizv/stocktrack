"use client";

import { useInventory } from "@/lib/store";
import { ActivityFeed } from "./ActivityFeed";
import { ReorderAlerts } from "./ReorderAlerts";
import { StatTiles } from "./StatTiles";
import { StockTable } from "./StockTable";
import { WasteChart } from "./WasteChart";

export function Dashboard() {
  const { state, rows, itemsById, week, wasteByItem } = useInventory();

  return (
    <div className="flex flex-col gap-4">
      <StatTiles rows={rows} events={state.events} week={week} itemsById={itemsById} />

      {/* Two columns that stack on smaller screens; the last card in each grows so the bottoms line up. */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4">
          <ReorderAlerts rows={rows} />
          <ActivityFeed events={state.events} itemsById={itemsById} className="flex-1" />
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <StockTable rows={rows} />
          <WasteChart week={week} wasteByItem={wasteByItem} itemsById={itemsById} className="flex-1" />
        </div>
      </div>
    </div>
  );
}
