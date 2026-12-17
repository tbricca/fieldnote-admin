import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryView } from "@/features/inventory/InventoryView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Inventory" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <InventoryView />
    </Suspense>
  );
}
