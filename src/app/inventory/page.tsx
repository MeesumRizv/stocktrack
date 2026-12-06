import type { Metadata } from "next";
import { InventoryPage } from "@/components/pages/InventoryPage";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StoreReady } from "@/lib/store";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return (
    <StoreReady fallback={<PageSkeleton variant="list" />}>
      <InventoryPage />
    </StoreReady>
  );
}
