import type { Metadata } from "next";
import { SettingsPage } from "@/components/pages/SettingsPage";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StoreReady } from "@/lib/store";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <StoreReady fallback={<PageSkeleton variant="narrow" />}>
      <SettingsPage />
    </StoreReady>
  );
}
