import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderDetailView } from "@/features/orders/OrderDetailView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Order" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageFallback />}>
      <OrderDetailView params={params} />
    </Suspense>
  );
}
