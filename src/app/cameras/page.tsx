import type { Metadata } from "next";
import { CamerasPage } from "@/components/pages/CamerasPage";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StoreReady } from "@/lib/store";

export const metadata: Metadata = { title: "Cameras" };

export default function Page() {
  return (
    <StoreReady fallback={<PageSkeleton variant="list" />}>
      <CamerasPage />
    </StoreReady>
  );
}
