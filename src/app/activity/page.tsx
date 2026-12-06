import type { Metadata } from "next";
import { ActivityPage } from "@/components/pages/ActivityPage";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StoreReady } from "@/lib/store";

export const metadata: Metadata = { title: "Activity" };

export default function Page() {
  return (
    <StoreReady fallback={<PageSkeleton variant="list" />}>
      <ActivityPage />
    </StoreReady>
  );
}
