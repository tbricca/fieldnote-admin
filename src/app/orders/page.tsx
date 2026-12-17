import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersView } from "@/features/orders/OrdersView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <OrdersView />
    </Suspense>
  );
}
