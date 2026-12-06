import { Dashboard } from "@/components/Dashboard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { StoreReady } from "@/lib/store";

export default function Page() {
  return (
    <StoreReady fallback={<PageSkeleton variant="dashboard" />}>
      <Dashboard />
    </StoreReady>
  );
}
